

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { eagerChunks, gzipKb } from "@/testing/bundle";

const DIST = join(process.cwd(), "dist-sdk");
const built = existsSync(join(DIST, "fillo.js"));

const EAGER_LIMIT_KB = 120;

const eager = () => eagerChunks(DIST, "fillo.js");

describe.skipIf(!built)("the packaged bundle", () => {
  it("Imports the SDK without eager work", () => {
    expect(gzipKb(DIST, eager())).toBeLessThanOrEqual(EAGER_LIMIT_KB);
  });

  it("keeps the editor itself behind a dynamic import", () => {

    const graph = eager().join(" ");
    expect(graph).not.toMatch(/Screens/);
  });

  it("keeps the PDF.js worker out of the entry chunk", () => {

    expect(existsSync(join(DIST, "pdf.worker.min.js"))).toBe(true);

    expect(existsSync(join(DIST, "pdf.worker.min.mjs"))).toBe(false);
    const entryGraph = eager().map((name) => readFileSync(join(DIST, name), "utf8"));
    expect(entryGraph.some((source) => source.includes("data:text/javascript;base64"))).toBe(false);
    expect(entryGraph.some((source) => source.includes("WorkerMessageHandler"))).toBe(false);
  });

  it("says it is a client module, for Next.js", () => {
    expect(readFileSync(join(DIST, "fillo.js"), "utf8").startsWith('"use client";')).toBe(true);
  });

  it("carries the fonts an integrator has to serve", () => {
    const files = readdirSync(DIST);
    expect(files).toContain("fonts.css");
    expect(files).toContain("fonts");
  });

  it("Loads the speech worker from a configured URL", () => {

    const shipped = readdirSync(DIST)
      .filter((name) => name.endsWith(".js"))
      .map((name) => readFileSync(join(DIST, name), "utf8"));
    expect(shipped.some((source) => source.includes("assets/parakeet"))).toBe(false);
    expect(existsSync(join(DIST, "assets"))).toBe(false);
    expect(existsSync(join(DIST, "speech", "parakeet.worker.js"))).toBe(true);
  });

  it("Ships WebAssembly as a separate asset", () => {

    const worker = join(DIST, "speech", "parakeet.worker.js");
    expect(statSync(worker).size).toBeLessThan(5_000_000);
    expect(existsSync(join(DIST, "speech", "ort-wasm-simd-threaded.jsep.wasm"))).toBe(true);
  });

  it("Ships the runtime loader as JavaScript", () => {

    expect(existsSync(join(DIST, "speech", "ort-wasm-simd-threaded.jsep.js"))).toBe(true);
    expect(existsSync(join(DIST, "speech", "ort-wasm-simd-threaded.jsep.mjs"))).toBe(false);
    const worker = readFileSync(join(DIST, "speech", "parakeet.worker.js"), "utf8");
    expect(worker).toMatch(/new URL\("ort-wasm-simd-threaded\.jsep\.js", import\.meta\.url\)/);
  });

  it("Loads WebAssembly relative to the runtime loader", () => {

    const worker = readFileSync(join(DIST, "speech", "parakeet.worker.js"), "utf8");
    expect(worker).not.toMatch(/new URL\("\/ort-wasm/);
    expect(worker).toMatch(/new URL\("ort-wasm-simd-threaded\.jsep\.wasm", import\.meta\.url\)/);
  });
});

describe("SDK assets", () => {
  it("Loads fonts relative to the stylesheet", () => {

    const css = readFileSync(join(process.cwd(), "public", "fonts.css"), "utf8");
    expect(css).not.toMatch(/url\(\//);
  });
});
