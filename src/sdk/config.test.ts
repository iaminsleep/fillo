import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocumentStorage } from "@/storage/DocumentStorage";
import { resetDocumentStorageForTests, storageFor } from "@/storage/createDocumentStorage";
import { WorkspaceStorage } from "@/storage/WorkspaceStorage";
import { resolveConfig } from "./config";

afterEach(() => {
  resetDocumentStorageForTests();
  vi.restoreAllMocks();
});

describe("configuration", () => {
  it("reports misspelled options", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    resolveConfig({ assetsBaseURL: "/fillo" } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"assetsBaseURL"'));
  });

  it("accepts asset paths and worker URLs from this origin", () => {
    const source = new URL("/pdf.worker.min.js", window.location.href).href;
    const config = resolveConfig({ assetsBaseUrl: "/fillo/", pdfWorkerSrc: source });
    expect(config.assetsBaseUrl).toBe("/fillo");
    expect(config.pdfWorkerSrc).toBe(source);
  });

  it.each([
    { assetsBaseUrl: "https://example.invalid/fillo" },
    { pdfWorkerSrc: "//example.invalid/pdf.worker.min.js" },
    { speech: { localModelBaseUrl: "https://example.invalid/speech" } },
  ])("rejects cross-origin asset configuration %j", (options) => {
    expect(() => resolveConfig(options)).toThrow(/application's origin/);
  });

  it("keeps host-provided storage and otherwise uses IndexedDB", () => {
    const theirs = { listTemplates: async () => [] } as unknown as DocumentStorage;
    expect(storageFor(resolveConfig({ storage: theirs }))).toBe(theirs);
    expect(storageFor(resolveConfig())).toBeInstanceOf(WorkspaceStorage);
  });

  it("isolates named browser workspaces", () => {
    const a = storageFor(resolveConfig({ workspace: "clinic_a" }));
    expect(storageFor(resolveConfig({ workspace: "clinic_b" }))).not.toBe(a);
    expect(storageFor(resolveConfig({ workspace: "clinic_a" }))).toBe(a);
  });
});
