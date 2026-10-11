import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { resolveInside } from "./safe-path.mjs";
import { isolationHeaders, root, serveSpeechAssets } from "./speech-assets.mjs";

const dist = join(root, "dist");
const index = join(dist, "index.html");
const host = process.env.FILLO_BIND_ADDRESS || "127.0.0.1";
const port = Number(process.env.FILLO_PORT || 3333);
const speech = serveSpeechAssets(join(dist, "speech-model"));
const headers = {
  ...isolationHeaders,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};
const pageRoutes = /^\/(?:dashboard|templates|documents|settings|editor\/[^/]+)\/?$/;

try {
  if (!(await stat(index)).isFile()) throw new Error();
} catch {
  console.error("Application build missing. Run npm run build first.");
  process.exit(1);
}

async function serveApp(req, res) {
  const path = (req.url ?? "/").split("?", 1)[0];
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.writeHead(405, { ...headers, Allow: "GET, HEAD" }).end();
  }
  const file = path === "/" || pageRoutes.test(path) ? index : resolveInside(dist, path.slice(1));
  if (!file) return res.writeHead(403, headers).end();
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return res.writeHead(404, headers).end();
  res.writeHead(200, {
    ...headers,
    "Content-Type": mime[extname(file)] ?? "application/octet-stream",
    "Content-Length": info.size,
    "Cache-Control": file.startsWith(join(dist, "assets") + "/")
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  const stream = createReadStream(file);
  stream.on("error", (error) => res.destroy(error));
  res.on("close", () => stream.destroy());
  stream.pipe(res);
}

createServer((req, res) => {
  speech(req, res, () => {
    void serveApp(req, res).catch(() => res.writeHead(500, headers).end());
  });
}).listen(port, host, () => console.log(`Fillo running at http://${host}:${port}`));
