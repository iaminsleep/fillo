import { PDFDocument } from "@cantoo/pdf-lib";
import { describe, expect, it } from "vitest";
import { A4, blankPdf } from "./blankPdf";

const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("Blank PDF", () => {
  it("Opens a three-page A4 PDF", async () => {
    const pdf = await PDFDocument.load(blankPdf(3));
    expect(pdf.getPages().map((page) => page.getSize())).toEqual(
      Array.from({ length: 3 }, () => A4),
    );
  });

  it("points its cross-reference table at the objects it names", () => {
    const out = text(blankPdf(3));
    const start = Number(out.slice(out.lastIndexOf("startxref") + 9).trim().split("\n")[0]);
    expect(out.slice(start, start + 4)).toBe("xref");

    const rows = out.slice(start).split("\n").slice(2);
    rows.forEach((row, i) => {
      if (!row.endsWith("n ")) return;
      const at = Number(row.slice(0, 10));
      expect(out.slice(at, at + `${i} 0 obj`.length)).toBe(`${i} 0 obj`);
    });
  });
});
