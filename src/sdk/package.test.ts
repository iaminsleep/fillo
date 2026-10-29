// @vitest-environment node

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIST = join(process.cwd(), "dist-sdk");
const built = existsSync(join(DIST, "package.json"));

describe.skipIf(!built)("the installed package", () => {
  it("Resolves exports without the import condition", () => {
    const manifest = JSON.parse(readFileSync(join(DIST, "package.json"), "utf8"));
    expect(manifest.exports["."].default).toBe("./fillo.js");
  });

  it("Preserves host files when copying assets", () => {
    const target = join(mkdtempSync(join(tmpdir(), "fillo-assets-")), "public", "fillo");
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "host-logo.svg"), "<svg/>");

    execFileSync(process.execPath, [join(DIST, "bin", "fillo-assets.mjs"), target, "--no-model"]);

    for (const name of ["fonts", "fonts.css", "pdf.worker.min.js", "parakeet.worker.js"]) {
      expect(existsSync(join(target, name))).toBe(true);
    }
    expect(readFileSync(join(target, "host-logo.svg"), "utf8")).toBe("<svg/>");
  });

  it("Removes obsolete SDK assets", () => {

    const target = join(mkdtempSync(join(tmpdir(), "fillo-assets-")), "public", "fillo");
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "ort-wasm-simd-threaded.jsep.mjs"), "old");
    writeFileSync(join(target, "pdf.worker.min.mjs"), "old");
    writeFileSync(join(target, "host-logo.svg"), "<svg/>");

    execFileSync(process.execPath, [join(DIST, "bin", "fillo-assets.mjs"), target, "--no-model"]);

    expect(existsSync(join(target, "ort-wasm-simd-threaded.jsep.mjs"))).toBe(false);
    expect(existsSync(join(target, "pdf.worker.min.mjs"))).toBe(false);
    expect(existsSync(join(target, "ort-wasm-simd-threaded.jsep.js"))).toBe(true);
    expect(readFileSync(join(target, "host-logo.svg"), "utf8")).toBe("<svg/>");
  });

  it("Pins speech weights by revision and checksum", () => {

    const manifest = JSON.parse(readFileSync(join(DIST, "speech-model.json"), "utf8"));
    expect(manifest.baseUrl).not.toMatch(/\/(main|master)$/);
    expect(manifest.files).toHaveLength(3);
    for (const file of manifest.files) {
      expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(file.size).toBeGreaterThan(0);
    }
  });
});
