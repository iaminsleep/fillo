import { StorageError } from "@/storage/errors";
import { splitModel } from "@/features/speech/parakeet/modelParts";
import type { Fillo } from "./fillo";
import { schemaProblems } from "./validateContext";

export interface FilloSetupCheck {
  name: "fonts" | "pdfWorker" | "speech" | "storage" | "context";
  ok: boolean;
  detail: string;
}

export function checkSetup(fillo: Fillo): Promise<FilloSetupCheck[]> {
  return Promise.all([
    checkFonts(fillo),
    checkPdfWorker(fillo),
    checkSpeech(fillo),
    checkStorage(fillo),
    checkContext(fillo),
  ]);
}

const FAMILIES = ["Bad Script", "Caveat", "IBM Plex Sans", "Marck Script"];

async function checkFonts({ config }: Fillo): Promise<FilloSetupCheck> {
  if (config.assetsBaseUrl) {
    const url = `${config.assetsBaseUrl}/fonts.css`;
    const missing = await assetProblem(url, /text\/css/i);
    return missing
      ? { name: "fonts", ok: false, detail: `${url} is not served (${missing})` }
      : { name: "fonts", ok: true, detail: url };
  }
  if (typeof document === "undefined" || !document.fonts) {
    return { name: "fonts", ok: true, detail: "no document to check" };
  }
  const declared = new Set([...document.fonts].map((face) => face.family.replace(/["']/g, "")));
  const missing = FAMILIES.filter((family) => !declared.has(family));
  return missing.length === 0
    ? { name: "fonts", ok: true, detail: "declared" }
    : {
        name: "fonts",
        ok: false,
        detail: `${missing.join(", ")} not declared: add import "@fillo/editor/fonts.css" to your app`,
      };
}

async function checkPdfWorker({ config }: Fillo): Promise<FilloSetupCheck> {
  if (!config.pdfWorkerSrc) return { name: "pdfWorker", ok: true, detail: "started from the package" };
  const missing = await assetProblem(config.pdfWorkerSrc, /javascript|ecmascript/i);
  if (missing) {
    return { name: "pdfWorker", ok: false, detail: `${config.pdfWorkerSrc} is not served (${missing})` };
  }

  return { name: "pdfWorker", ok: true, detail: config.pdfWorkerSrc };
}

async function checkSpeech({ config }: Fillo): Promise<FilloSetupCheck> {
  if (import.meta.env.DEV) {
    return { name: "speech", ok: true, detail: "Vite development worker" };
  }
  const base = config.speech.localModelBaseUrl;

  const scripts = ["parakeet.worker.js", "ort-wasm-simd-threaded.jsep.js"];
  const needed = [
    ...scripts, "ort-wasm-simd-threaded.jsep.wasm",
    "encoder-model.int8.onnx", "decoder_joint-model.int8.onnx", "vocab.txt",
  ];

  const problems = (
    await Promise.all(
      needed.flatMap((name) => {
        const url = `${base}/${name}`;
        const paths = splitModel(url)?.parts.map((part) => part.path) ?? [url];
        return paths.map(async (path) => {
          const why = await assetProblem(path, scripts.includes(name) ? /javascript|ecmascript/i : undefined);
          return why ? `${path} (${why})` : null;
        });
      }),
    )
  ).filter((problem): problem is string => problem !== null);

  return problems.length === 0
    ? { name: "speech", ok: true, detail: base }
    : {
        name: "speech",
        ok: false,
        detail: `${base}: ${problems.join(", ")}. Run npx fillo-assets <dir> and point speech.localModelBaseUrl at it`,
      };
}

async function assetProblem(url: string, expected?: RegExp): Promise<string | null> {
  try {
    let res = await fetch(url, { method: "HEAD", mode: "same-origin" });
    if (res.status === 405) res = await fetch(url, { mode: "same-origin" });
    if (res.body) await res.body.cancel().catch(() => {});
    if (!res.ok) return `HTTP ${res.status}`;
    const type = res.headers.get("content-type")?.split(";")[0];
    if (type && (/^(text\/html|application\/xhtml\+xml)$/i.test(type) || (expected && !expected.test(type)))) {
      return `unexpected content type ${type}`;
    }
    return null;
  } catch (e) {
    return messageOf(e);
  }
}

async function checkStorage({ config }: Fillo): Promise<FilloSetupCheck> {
  if (!config.storage) return { name: "storage", ok: true, detail: "this browser's IndexedDB" };
  try {
    const templates = await config.storage.listTemplates();
    return { name: "storage", ok: true, detail: `${templates.length} templates` };
  } catch (e) {
    return { name: "storage", ok: false, detail: storageHint(e) };
  }
}

function storageHint(e: unknown): string {
  if (!(e instanceof StorageError)) return messageOf(e);
  return e.key;
}

async function checkContext({ config }: Fillo): Promise<FilloSetupCheck> {
  const context = config.context;
  if (!context) return { name: "context", ok: true, detail: "not configured" };

  let schema;
  try {
    schema = await context.schema();
  } catch (e) {
    return { name: "context", ok: false, detail: `context.schema() failed: ${messageOf(e)}` };
  }

  const wrong = schemaProblems(schema)[0];
  if (wrong) return { name: "context", ok: false, detail: wrong };

  const kind = schema.kinds[0]?.kind;
  if (!kind) {
    return { name: "context", ok: true, detail: `${schema.keys.length} keys, no kinds` };
  }
  try {
    const page = await context.list(kind);
    return {
      name: "context",
      ok: true,
      detail: `${schema.kinds.length} kinds, ${schema.keys.length} keys, ${page.items.length} records of "${kind}"`,
    };
  } catch (e) {
    return { name: "context", ok: false, detail: `context.list("${kind}") failed: ${messageOf(e)}` };
  }
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
