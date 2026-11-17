import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { build } from "vite";

import { modelDir, root, speechManifest as pinned } from "./speech-assets.mjs";
const output = join(root, "dist-pages");
const partLimit = 20 * 1024 ** 2;
const pagesLimit = 25 * 1024 ** 2;

async function stageModel(speechDir) {
  const manifest = {};
  await mkdir(speechDir, { recursive: true });
  for (const weight of pinned.files) {
    const source = join(modelDir, weight.name);
    if (weight.size <= partLimit) {
      await copyFile(source, join(speechDir, weight.name));
      continue;
    }

    const prefix = `chunks/${weight.name}/${weight.sha256}`;
    const directory = join(speechDir, prefix);
    await mkdir(directory, { recursive: true });
    const hash = createHash("sha256");
    const parts = [];
    let size = 0;
    for await (const chunk of createReadStream(source, { highWaterMark: partLimit })) {
      const filename = `${String(parts.length).padStart(3, "0")}.part`;
      await writeFile(join(directory, filename), chunk);
      hash.update(chunk);
      size += chunk.length;
      parts.push({
        path: `/speech-model/${prefix}/${filename}`,
        bytes: chunk.length,
        sha256: createHash("sha256").update(chunk).digest("hex"),
      });
    }
    if (size !== weight.size || hash.digest("hex") !== weight.sha256) {
      throw new Error(`Invalid model size or checksum: ${weight.name}`);
    }
    manifest[`/speech-model/${weight.name}`] = { size, tag: weight.sha256, parts };
    console.log(`${weight.name}: ${parts.length} parts`);
  }
  return manifest;
}

execFileSync(process.execPath, [join(root, "scripts/fetch-speech-model.mjs"), ...process.argv.slice(2)], { stdio: "inherit" });
const staging = await mkdtemp(join(root, ".dist-pages-"));
try {
  const speechDir = join(staging, "speech-model");
  const model = await stageModel(speechDir);
  const define = { __PAGES_MODEL_PARTS__: JSON.stringify(model) };
  await build({
    root,
    define,
    build: { outDir: staging, emptyOutDir: false, copyPublicDir: false },
  });
  await build({
    root,
    configFile: join(root, "vite.config.worker.ts"),
    define,
    build: { outDir: speechDir, emptyOutDir: false },
  });
  await copyFile(join(root, "deploy/pages/_headers"), join(staging, "_headers"));
  await writeFile(join(speechDir, "404.html"), "<!doctype html><title>Asset not found</title><h1>Asset not found</h1>");

  const entries = await readdir(staging, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    if ((await stat(path)).size > pagesLimit) {
      throw new Error(`Pages asset exceeds 25 MiB: ${relative(staging, path)}`);
    }
  }
  await rm(output, { force: true, recursive: true });
  await rename(staging, output);
  console.log("Cloudflare Pages build ready in dist-pages/");
} finally {
  await rm(staging, { force: true, recursive: true });
}
