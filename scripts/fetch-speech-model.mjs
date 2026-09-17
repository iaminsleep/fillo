#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { join } from "node:path";
import { modelDir as targetDir, speechManifest as manifest } from "./speech-assets.mjs";

const offline = process.argv.includes("--offline");
const baseUrl = (process.env.FILLO_SPEECH_MODEL_BASE_URL || manifest.baseUrl).replace(/\/$/, "");
mkdirSync(targetDir, { recursive: true });

async function sha256(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

for (const wanted of manifest.files) {
  const target = join(targetDir, wanted.name);
  if (statSafe(target) === wanted.size && await sha256(target) === wanted.sha256) {
    console.log(`${wanted.name}: verified`);
    continue;
  }

  if (offline) throw new Error(`Missing or invalid local model file: ${target}`);

  const part = `${target}.${randomUUID()}.part`;
  try {
    const response = await fetch(`${baseUrl}/${wanted.name}`);
    if (!response.ok || !response.body) throw new Error(`${wanted.name}: HTTP ${response.status}`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(part, { flags: "wx" }));
    if (statSafe(part) !== wanted.size || await sha256(part) !== wanted.sha256) {
      throw new Error(`${wanted.name}: size or SHA-256 mismatch`);
    }
    renameSync(part, target);
    console.log(`${wanted.name}: verified`);
  } finally {
    rmSync(part, { force: true });
  }
}

function statSafe(path) {
  try { return statSync(path).size; } catch { return -1; }
}
