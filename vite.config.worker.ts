import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({

  base: "./",

  publicDir: false,
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    target: "es2022",
    outDir: "dist-sdk/speech",
    emptyOutDir: true,

    assetsInlineLimit: 0,
    minify: false,
    rollupOptions: {
      input: fileURLToPath(
        new URL("./src/features/speech/parakeet/parakeet.worker.ts", import.meta.url),
      ),
      output: {
        format: "es",
        entryFileNames: "parakeet.worker.js",
        chunkFileNames: "[name]-[hash].js",

        assetFileNames: (asset) => (asset.names?.[0] ?? "[name]").replace(/\.mjs$/, ".js"),
      },
    },
  },
});
