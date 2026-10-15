import { fileURLToPath, URL } from "node:url";
import { cpSync, copyFileSync, readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function copyRuntimeAssets(): Plugin {
  const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
  return {
    name: "fillo-copy-runtime-assets",
    closeBundle() {

      copyFileSync(
        at("./node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
        at("./dist-sdk/pdf.worker.min.js"),
      );
      copyFileSync(at("./public/fonts.css"), at("./dist-sdk/fonts.css"));
      cpSync(at("./public/fonts"), at("./dist-sdk/fonts"), { recursive: true });
    },
  };
}

const { version } = JSON.parse(readFileSync(fileURLToPath(new URL("./package.json", import.meta.url)), "utf8"));

export default defineConfig({
  plugins: [react(), tailwindcss(), copyRuntimeAssets()],

  publicDir: false,

  define: { __FILLO_VERSION__: JSON.stringify(version) },
  resolve: {
    alias: [

      {
        find: "@/features/speech/parakeet/workerUrl",
        replacement: fileURLToPath(
          new URL("./src/features/speech/parakeet/workerUrl.sdk.ts", import.meta.url),
        ),
      },
      { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
    ],
  },

  worker: { format: "es" as const },
  build: {
    target: "es2022",
    outDir: "dist-sdk",

    minify: false,

    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: fileURLToPath(new URL("./src/sdk/index.ts", import.meta.url)),
      formats: ["es"],
      fileName: () => "fillo.js",
    },
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime", "react-dom/client"],
      output: {

        banner: '"use client";',
      },
    },
  },
});
