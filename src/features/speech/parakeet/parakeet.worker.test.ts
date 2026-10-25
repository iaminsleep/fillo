import { Blob } from "node:buffer";
import { createHash, webcrypto } from "node:crypto";
import { URL } from "node:url";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fromUrls } from "parakeet.js";
import type { ToWorker } from "./protocol";

vi.mock("onnxruntime-web", () => ({ env: { wasm: {} } }));
vi.mock("parakeet.js", () => ({
  fromUrls: vi.fn(async () => ({ tokenizer: {} })),
}));

const urls = { encoder: "/encoder.onnx", decoder: "/decoder.onnx", tokenizer: "/vocab.txt" };
const html = "<!doctype html><html><title>Fillo</title></html>";
const worker = {
  onmessage: null as ((event: { data: ToWorker }) => Promise<void>) | null,
  postMessage: vi.fn(),
};

async function load() {
  await import("./parakeet.worker");
  await worker.onmessage!({ data: { type: "load", urls } });
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  worker.onmessage = null;
  vi.stubGlobal("self", worker);
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn(() => "blob:model");
    static revokeObjectURL = vi.fn();
  });
});

afterEach(() => vi.unstubAllGlobals());

it.each(["text/html; charset=utf-8", "application/octet-stream"])(
  "rejects a page served as %s before starting recognition even without IndexedDB",
  async (contentType) => {
    vi.stubGlobal("indexedDB", undefined);
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => new Response(
      options?.method === "HEAD" ? null : html,
      { headers: { "content-type": contentType } },
    )));

    await load();

    expect(fromUrls).not.toHaveBeenCalled();
    expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({
      type: "error",
      message: `speech model: expected a model file at ${urls.encoder}`,
    }));
  },
);

it("Replaces cached HTML when HEAD is unsupported", async () => {
  const indexedDB = new IDBFactory();
  vi.stubGlobal("indexedDB", indexedDB);
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("fillo-speech-model", 1);
    request.onupgradeneeded = () => {
      const files = request.result.createObjectStore("files");
      files.put({ blob: new Blob([html]), tag: "", size: html.length }, urls.tokenizer);
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  });
  const fetchFile = vi.fn(async (_url, options) => options?.method === "HEAD"
    ? new Response(null, { status: 405 })
    : new Response("<blk> 0"));
  vi.stubGlobal("fetch", fetchFile);

  await load();

  expect(fetchFile).toHaveBeenCalledWith(urls.tokenizer, { mode: "same-origin" });
  expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: "ready" }));
  expect(fromUrls).toHaveBeenCalledOnce();
});

it.each([false, true])("verifies Pages model parts before inference (corrupted: %s)", async (corrupted) => {
  const payloads = ["first", "second"];
  const parts = payloads.map((text, index) => ({
    path: `/chunks/${index}.part`,
    bytes: text.length,
    sha256: createHash("sha256").update(text).digest("hex"),
  }));
  vi.stubGlobal("__PAGES_MODEL_PARTS__", { [urls.encoder]: { size: 11, tag: "revision", parts } });
  vi.stubGlobal("Blob", Blob);
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("indexedDB", undefined);
  const fetchFile = vi.fn(async (url, options) => {
    if (options?.method === "HEAD") return new Response(null);
    if (url === parts[0].path) return new Response(payloads[0]);
    if (url === parts[1].path) return new Response(corrupted ? "xxxxxx" : payloads[1]);
    return new Response("model asset");
  });
  vi.stubGlobal("fetch", fetchFile);

  await load();

  expect(fetchFile.mock.calls.some(([url]) => url === urls.encoder)).toBe(false);
  if (corrupted) {
    expect(fromUrls).not.toHaveBeenCalled();
    expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({
      type: "error",
      message: "speech model: checksum mismatch for /chunks/1.part",
    }));
  } else {
    expect(fromUrls).toHaveBeenCalledOnce();
    const request = vi.mocked(globalThis.URL.createObjectURL).mock.calls[0][0] as Blob;
    expect(await request.text()).toBe("firstsecond");
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "progress", loaded: 11, total: 11 });
  }
});
