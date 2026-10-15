#!/usr/bin/env node

import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ASSETS = ["fonts", "fonts.css", "pdf.worker.min.js", "speech"];

const args = process.argv.slice(2);
const withModel = !args.includes("--no-model");
const target = resolve(args.find((arg) => !arg.startsWith("--")) ?? "public/fillo");
const pkg = fileURLToPath(new URL("..", import.meta.url));

const model = JSON.parse(readFileSync(new URL("../speech-model.json", import.meta.url), "utf8"));

const baseUrl = process.env.FILLO_SPEECH_MODEL_BASE_URL?.replace(/\/$/, "") ?? model.baseUrl;

const missing = ASSETS.filter((name) => !existsSync(join(pkg, name)));
if (missing.length > 0) {
  console.error(`[fillo] ${missing.join(", ")} missing from ${pkg}. Reinstall @fillo/editor.`);
  process.exit(1);
}

mkdirSync(target, { recursive: true });

const OURS = [/^fonts\.css$/, /^pdf\.worker\.min\./, /^parakeet\.worker\./, /^ort-wasm-/];
for (const name of readdirSync(target)) {
  if (OURS.some((pattern) => pattern.test(name))) rmSync(join(target, name), { force: true });
}

for (const name of ASSETS) {

  rmSync(join(target, name), { recursive: true, force: true });
  cpSync(join(pkg, name), join(target, name), { recursive: true });
}

const SPEECH = ["parakeet.worker.js", "ort-wasm-simd-threaded.jsep.js", "ort-wasm-simd-threaded.jsep.wasm"];
for (const name of SPEECH) {
  rmSync(join(target, name), { force: true });
  cpSync(join(target, "speech", name), join(target, name));
}
rmSync(join(target, "speech"), { recursive: true, force: true });
console.log(`[fillo] assets copied to ${target}`);

if (!withModel) {
  console.log("[fillo] Model download skipped");
  process.exit(0);
}

async function sha256(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

async function intact(path, want) {
  if (!existsSync(path)) return false;

  if (statSync(path).size !== want.size) return false;
  return (await sha256(path)) === want.sha256;
}

for (const want of model.files) {
  const file = join(target, want.name);
  if (await intact(file, want)) {
    console.log(`[fillo] ${want.name}: verified`);
    continue;
  }
  if (existsSync(file)) console.log(`[fillo] ${want.name}: replacing invalid file`);

  const url = `${baseUrl}/${want.name}`;
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    console.error(`[fillo] ${want.name}: HTTP ${response.status} for ${url}`);
    process.exit(1);
  }
  const part = `${file}.part`;
  await pipeline(response.body, createWriteStream(part));

  const got = await sha256(part);
  if (got !== want.sha256) {
    rmSync(part, { force: true });
    console.error(`[fillo] ${want.name}: Checksum mismatch`);
    console.error(`[fillo]   expected ${want.sha256}`);
    console.error(`[fillo]   actual   ${got}`);
    process.exit(1);
  }
  renameSync(part, file);
  const kb = statSync(file).size / 1024;
  console.log(`[fillo] ${want.name}: ${kb < 1024 ? `${Math.round(kb)} KB` : `${Math.round(kb / 1024)} MB`} downloaded`);
}
console.log(`[fillo] Model ready at ${target}`);
