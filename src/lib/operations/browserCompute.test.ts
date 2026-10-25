import { beforeEach, describe, expect, it, vi } from "vitest";
import { browserComputeFor } from "./browserCompute";
import { Fillo } from "@/sdk/fillo";

const drawn = vi.hoisted(() => vi.fn(async () => new Uint8Array([1])));
vi.mock("@/lib/pdf/renderPdf", () => ({ renderPdf: drawn }));
vi.mock("@/lib/pdf/fonts", () => ({ builtInFonts: async () => ({}) }));

describe("browser document work", () => {
  beforeEach(() => {
    drawn.mockClear();
  });

  it("renders without making a request", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    const template = { schema_version: 1, template_id: "t", version: 1, document_id: "d", pages: [] } as never;
    await browserComputeFor(new Fillo()).render({
      pdfBlob: new Blob([new Uint8Array([1])]),
      template,
      data: { field: "value" },
      hand: "slanted",
      color: "blue",
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(drawn).toHaveBeenCalledWith(expect.anything(), template, { field: "value" }, expect.objectContaining({ hand: "slanted", color: "blue" }));
    fetch.mockRestore();
  });
});
