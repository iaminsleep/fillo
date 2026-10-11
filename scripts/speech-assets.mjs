import { createReadStream, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const modelDir = resolve(root, process.env.FILLO_SPEECH_MODEL_DIR || ".speech-model");
export const speechManifest = JSON.parse(readFileSync(join(root, "speech-model.json"), "utf8"));

export const isolationHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
};

const modelNames = new Set(speechManifest.files.map(({ name }) => name));
const workerNames = new Set([
  "parakeet.worker.js", "ort-wasm-simd-threaded.jsep.js", "ort-wasm-simd-threaded.jsep.wasm",
]);
const contentTypes = {
  ".js": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

export function serveSpeechAssets(workerDir) {
  return (req, res, next) => {
    const path = req.url?.split("?", 1)[0] ?? "";
    if (!path.startsWith("/speech-model/")) return next();
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...isolationHeaders, Allow: "GET, HEAD" }).end();
      return;
    }

    const name = path.slice("/speech-model/".length);
    const directory = modelNames.has(name) ? modelDir : workerNames.has(name) ? workerDir : undefined;
    const file = directory ? join(directory, name) : null;
    let info;
    try {
      if (file) info = statSync(file, { throwIfNoEntry: false });
    } catch {
      res.writeHead(500, isolationHeaders).end();
      return;
    }
    if (!info?.isFile()) {
      res.writeHead(404, { ...isolationHeaders, "Content-Type": "text/plain; charset=utf-8" })
        .end("Speech asset not found. Run npm run speech-model for weights or npm run build for the worker.\n");
      return;
    }

    res.writeHead(200, {
      ...isolationHeaders,
      "Content-Type": contentTypes[extname(name)] ?? "application/octet-stream",
      "Content-Length": info.size,
      "Last-Modified": info.mtime.toUTCString(),
      ETag: `"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`,
      "Cache-Control": "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(file);
    stream.on("error", (error) => res.destroy(error));
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  };
}
