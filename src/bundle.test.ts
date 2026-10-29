

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { eagerChunks, gzipKb } from "@/testing/bundle";

const DIST = join(process.cwd(), "dist");
const ASSETS = join(DIST, "assets");
const built = existsSync(join(DIST, "index.html"));

const EAGER_LIMIT_KB = 150;

function eager(): string[] {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  const entry = html.match(/src="\/assets\/([^"]+\.js)"/)?.[1];
  if (!entry) throw new Error("no module script in dist/index.html");
  return eagerChunks(ASSETS, entry);
}

describe.skipIf(!built)("the application bundle", () => {
  it("costs little to open the front page", () => {
    expect(gzipKb(ASSETS, eager())).toBeLessThanOrEqual(EAGER_LIMIT_KB);
  });

  it("keeps the workspace behind a dynamic import", () => {

    const graph = eager().join(" ");
    for (const chunk of ["AppShell", "EditorPage", "createDocumentStorage", "DashboardPage"]) {
      expect(graph, `${chunk} is reachable without a dynamic import`).not.toMatch(chunk);
    }
  });

  it("Ships a separate PDF.js worker", () => {
    const files = readdirSync(ASSETS);
    expect(files.some((name) => name.includes("pdf.worker"))).toBe(true);
    const entryGraph = eager().map((name) => readFileSync(join(ASSETS, name), "utf8"));
    expect(entryGraph.some((source) => source.includes("data:text/javascript;base64"))).toBe(false);
  });
});
