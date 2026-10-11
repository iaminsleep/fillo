import { readFileSync } from "node:fs";
import { cp } from "node:fs/promises";
import { fileURLToPath, URL } from "node:url";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { isolationHeaders, serveSpeechAssets } from "./scripts/speech-assets.mjs";

const publicDir = fileURLToPath(new URL("./public", import.meta.url));
const legacyModelDir = resolve(publicDir, "speech-model");

const { version } = JSON.parse(
  readFileSync(fileURLToPath(new URL("./package.json", import.meta.url)), "utf8"),
) as { version: string };

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "fillo-speech-assets",
      configureServer(server) {
        server.middlewares.use(serveSpeechAssets());
      },
      configurePreviewServer(server) {
        server.middlewares.use(serveSpeechAssets(resolve(server.config.root, server.config.build.outDir, "speech-model")));
      },
    },
    {
      name: "fillo-public-assets",
      apply: "build",
      async writeBundle({ dir }) {
        if (dir) await cp(publicDir, dir, { recursive: true, filter: (source) => source !== legacyModelDir });
      },
    },
    {
      name: "fillo-license-notices",
      apply: "build",
      generateBundle() {
        for (const fileName of ["LICENSE", "THIRD_PARTY_NOTICES.md"]) {
          const source = readFileSync(new URL(fileName, import.meta.url), "utf8")
            .replaceAll("public/licenses/", "licenses/");
          this.emitFile({ type: "asset", fileName, source });
        }
      },
    },
  ],

  define: { __FILLO_VERSION__: JSON.stringify(version) },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    copyPublicDir: false,
    target: "es2022",
    chunkSizeWarningLimit: 2000,
  },
  optimizeDeps: { include: ["onnxruntime-web", "parakeet.js"] },

  worker: { format: "es" as const },
  preview: { host: process.env.FILLO_BIND_ADDRESS || "127.0.0.1", port: Number(process.env.FILLO_PORT || 3333), strictPort: true, headers: isolationHeaders },
  server: {
    host: process.env.FILLO_BIND_ADDRESS || "127.0.0.1",
    port: Number(process.env.FILLO_PORT || 3333),
    strictPort: true,
    headers: isolationHeaders,
    watch: {
      usePolling: process.env.CHOKIDAR_USEPOLLING === "true",
      ignored: ["**/.speech-model/**", "**/dist-sdk/**", "**/dist-pages/**", "**/.dist-pages-*/**", "**/test-results/**"],
    },
  },
});
