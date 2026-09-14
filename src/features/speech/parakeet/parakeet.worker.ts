
import { env as ortEnv } from "onnxruntime-web";
import ortMjs from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import { fromUrls } from "parakeet.js";
import { fixDetokenisation } from "./detokenise";
import { assembleModel, splitModel } from "./modelParts";
import type { FromWorker, ModelUrls, ToWorker } from "./protocol";

const SAMPLE_RATE = 16_000;

const INITIAL_CAPACITY = SAMPLE_RATE * 4;

const MAX_SEGMENT_SAMPLES = SAMPLE_RATE * 30;

const MIN_PASS_SAMPLES = SAMPLE_RATE;

ortEnv.wasm.wasmPaths = { mjs: ortMjs, wasm: ortWasm };

type Model = Awaited<ReturnType<typeof fromUrls>>;

interface Session {
  id: string;
  pcm: Float32Array;
  length: number;

  pending: boolean;

  closing: boolean;

  closeSegment: boolean;

  committed: string;
}

let model: Model | null = null;
let loading: Promise<void> | null = null;

let current: Session | null = null;
let running = false;

const post = (message: FromWorker) => self.postMessage(message);

const MODEL_DB = "fillo-speech-model";
const MODEL_STORE = "files";

function openModelDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MODEL_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(MODEL_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB"));
  });
}

interface StoredFile {
  blob: Blob;

  tag: string;
  size: number;
}

function readFile(db: IDBDatabase, key: string): Promise<StoredFile | undefined> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(MODEL_STORE, "readonly").objectStore(MODEL_STORE).get(key);
    request.onsuccess = () => resolve(request.result as StoredFile | undefined);
    request.onerror = () => reject(request.error ?? new Error("indexedDB read"));
  });
}

function writeFile(db: IDBDatabase, key: string, file: StoredFile): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MODEL_STORE, "readwrite");
    tx.objectStore(MODEL_STORE).put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("indexedDB write"));
  });
}

interface Stamp {
  size: number;
  tag: string;
}

function isHtml(contentType: string | null): boolean {
  const mime = contentType?.split(";", 1)[0].trim().toLowerCase();
  return mime === "text/html" || mime === "application/xhtml+xml";
}

async function isModelFile(blob: Blob): Promise<boolean> {
  if (blob.size === 0 || isHtml(blob.type)) return false;
  const opening = await blob.slice(0, 256).text();
  return !/^\s*<(?:!doctype\s+html\b|html\b)/i.test(opening);
}

async function stampOf(url: string): Promise<Stamp | null> {
  const split = splitModel(url);
  if (split) return { size: split.size, tag: split.tag };
  try {
    const head = await fetch(url, { method: "HEAD", mode: "same-origin" });
    if (!head.ok || isHtml(head.headers.get("content-type"))) return null;
    return {
      size: Number(head.headers.get("content-length") ?? 0),
      tag: head.headers.get("etag") ?? head.headers.get("last-modified") ?? "",
    };
  } catch {

    return null;
  }
}

function stale(stored: StoredFile, stamp: Stamp | null): boolean {
  if (!stamp) return false;
  if (stamp.tag && stored.tag) return stamp.tag !== stored.tag;
  return stamp.size > 0 && stamp.size !== stored.size;
}

async function fetchBlob(url: string, overall: number, before: number): Promise<Blob> {
  const split = splitModel(url);
  if (split) {
    return assembleModel(split, (loaded) =>
      post({ type: "progress", loaded: overall ? before + loaded : loaded, total: overall || split.size }),
    );
  }

  const response = await fetch(url, { mode: "same-origin" });
  if (!response.ok || !response.body) throw new Error(`speech model: ${response.status} for ${url}`);
  const invalidAsset = () => new Error(`speech model: expected a model file at ${url}`);
  if (isHtml(response.headers.get("content-type"))) {
    await response.body.cancel().catch(() => {});
    throw invalidAsset();
  }

  const total = overall || Number(response.headers.get("content-length") ?? 0);
  let loaded = overall ? before : 0;
  let shown = -1;
  const counted = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength;

        const percent = total ? Math.floor((loaded / total) * 100) : 0;
        if (percent !== shown) {
          shown = percent;
          post({ type: "progress", loaded, total });
        }
        controller.enqueue(chunk);
      },
    }),
  );
  const blob = await new Response(counted).blob();
  if (!(await isModelFile(blob))) throw invalidAsset();
  return blob;
}

async function cachedModel(urls: ModelUrls): Promise<{ urls: ModelUrls; revoke: () => void }> {
  const files = [urls.encoder, urls.decoder, urls.tokenizer];
  const db = await openModelDb().catch(() => null);
  let blobs: Blob[];
  try {
    blobs = await loadModelFiles(files, db);
  } finally {
    db?.close();
  }
  const objectUrls = blobs.map((blob) => URL.createObjectURL(blob));
  return {
    urls: { encoder: objectUrls[0], decoder: objectUrls[1], tokenizer: objectUrls[2] },
    revoke: () => objectUrls.forEach((one) => URL.revokeObjectURL(one)),
  };
}

async function loadModelFiles(files: string[], db: IDBDatabase | null): Promise<Blob[]> {
  const held = db ? await Promise.all(files.map(async (url) => {
    const kept = await readFile(db, url).catch(() => undefined);
    return kept && await isModelFile(kept.blob) ? kept : undefined;
  })) : [];
  const stamps = await Promise.all(files.map(stampOf));
  const wanted = files.filter((_, at) => {
    const kept = held[at];
    if (!kept) return true;
    const split = splitModel(files[at]);
    return split ? kept.tag !== split.tag || kept.blob.size !== split.size : stale(kept, stamps[at]);
  });

  let total = 0;
  for (const [at, url] of files.entries()) {
    if (!wanted.includes(url)) continue;
    const size = stamps[at]?.size ?? 0;
    if (!size) {
      total = 0;
      break;
    }
    total += size;
  }

  let loaded = 0;
  const blobs: Blob[] = [];
  for (const [at, url] of files.entries()) {
    const kept = held[at];
    if (kept && !wanted.includes(url)) {
      blobs.push(kept.blob);
      continue;
    }

    const blob = await fetchBlob(url, total, loaded);
    loaded += blob.size;
    const stamp = stamps[at];
    if (db) {
      await writeFile(db, url, {
        blob,
        tag: stamp?.tag ?? "",
        size: stamp?.size || blob.size,
      }).catch(() => {});
    }
    blobs.push(blob);
  }
  return blobs;
}

async function load(urls: ModelUrls): Promise<void> {
  if (model) return;
  if (loading) return loading;
  loading = (async () => {
    const local = await cachedModel(urls);
    try {
      const loaded = await fromUrls({
        encoderUrl: local.urls.encoder,
        decoderUrl: local.urls.decoder,
        tokenizerUrl: local.urls.tokenizer,
        backend: "wasm",
        preprocessorBackend: "js",
      });
      fixDetokenisation(loaded);
      model = loaded;
    } finally {
      local.revoke();
    }
    post({ type: "ready" });
  })();
  return loading;
}

function join(committed: string, latest: string): string {
  if (!committed) return latest;
  if (!latest) return committed;
  return `${committed} ${latest}`;
}

const drained = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function append(session: Session, pcm: Float32Array): void {
  if (session.length + pcm.length > session.pcm.length) {
    let capacity = session.pcm.length || INITIAL_CAPACITY;
    while (capacity < session.length + pcm.length) capacity *= 2;
    const grown = new Float32Array(capacity);
    grown.set(session.pcm.subarray(0, session.length));
    session.pcm = grown;
  }
  session.pcm.set(pcm, session.length);
  session.length += pcm.length;
  if (session.length >= MAX_SEGMENT_SAMPLES) session.closeSegment = true;
}

async function pump(): Promise<void> {
  if (running || !model) return;
  running = true;
  try {
    for (;;) {

      await drained();
      const session = current;
      if (!session?.pending) return;

      const closing = session.closing;
      const closeSegment = session.closeSegment;
      session.pending = false;

      if (!closing && !closeSegment && session.length < MIN_PASS_SAMPLES) continue;

      let text = "";
      if (session.length > 0) {
        const result = await model.transcribe(session.pcm.subarray(0, session.length), SAMPLE_RATE, {});
        text = result.utterance_text ?? "";
      }

      if (current !== session) continue;

      const whole = join(session.committed, text);
      if (closeSegment && !closing) {
        session.committed = whole;
        session.length = 0;
        session.closeSegment = false;
      }

      if (!closing) {
        post({ type: "partial", sessionId: session.id, text: whole });
        continue;
      }
      current = null;
      post({ type: "final", sessionId: session.id, text: whole });
      return;
    }
  } finally {
    running = false;
  }
}

self.onmessage = async (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    if (message.type === "load") {
      await load(message.urls);
      await pump();
      return;
    }
    if (!model) return;

    if (message.type === "session") {

      current = {
        id: message.sessionId,
        pcm: new Float32Array(INITIAL_CAPACITY),
        length: 0,
        pending: false,
        closing: false,
        closeSegment: false,
        committed: "",
      };
      return;
    }

    if (message.type === "abort") {
      if (current?.id === message.sessionId) current = null;
      return;
    }

    if (current?.id !== message.sessionId) {

      if (message.type === "final") {
        post({ type: "final", sessionId: message.sessionId, text: "" });
      }
      return;
    }

    if (message.type === "audio") append(current, message.pcm);
    if (message.type === "segment") current.closeSegment = true;
    if (message.type === "final") current.closing = true;
    current.pending = true;
    await pump();
  } catch (error) {
    post({
      type: "error",
      sessionId: "sessionId" in message ? message.sessionId : undefined,
      message: error instanceof Error ? error.message : String(error),
      ...(error instanceof Error && { stack: error.stack }),
    });
  }
};
