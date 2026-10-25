import { OPS } from "pdfjs-dist";
import type { PDFPageProxy } from "pdfjs-dist";
import { describe, expect, it } from "vitest";
import { readPage } from "./pageText";

type Operator = [number, unknown[]];

const glyphs = (text: string, width = 500) =>
  [...text].map((unicode) => ({ unicode, width, isSpace: unicode === " " }));

function pageWith(operators: Operator[]): PDFPageProxy {
  return {
    getOperatorList: async () => ({
      fnArray: operators.map(([fn]) => fn),
      argsArray: operators.map(([, args]) => args),
    }),
    getViewport: () => ({ transform: [1, 0, 0, 1, 0, 0] }),
    commonObjs: {
      get: () => ({ ascent: 0.75, descent: -0.25, data: new Uint8Array([1]) }),
    },
  } as unknown as PDFPageProxy;
}

const text = (x: number, y: number, value: string, width = 500): Operator[] => [
  [OPS.beginText, []],
  [OPS.setFont, ["font", 10]],
  [OPS.setTextMatrix, [1, 0, 0, 1, x, y]],
  [OPS.showText, [glyphs(value, width)]],
];

describe("PDF page text", () => {
  it("applies and restores form transforms", async () => {
    const page = pageWith([
      [OPS.paintFormXObjectBegin, [[1, 0, 0, 1, 100, 0], [0, 0, 20, 20]]],
      ...text(0, 10, "inside"),
      [OPS.paintFormXObjectEnd, []],
      ...text(0, 10, "outside"),
    ]);

    const result = await readPage(page);

    expect(result.words).toEqual([
      expect.objectContaining({ x0: 0, text: "outside" }),
      expect.objectContaining({ x0: 100, text: "inside" }),
    ]);
  });

  it("uses unrotated page coordinates", async () => {
    const base = pageWith(text(0, 10, "word"));
    const page = {
      ...base,
      getViewport: (options?: { rotation?: number }) => ({
        transform:
          options?.rotation === 0
            ? [1, 0, 0, 1, 0, 0]
            : [0, 1, -1, 0, 100, 0],
      }),
    } as unknown as PDFPageProxy;

    const result = await readPage(page);

    expect(result.words).toEqual([expect.objectContaining({ x0: 0, text: "word" })]);
  });

  it("keeps a null form matrix as identity", async () => {
    const page = pageWith([
      [OPS.paintFormXObjectBegin, [null, [0, 0, 20, 20]]],
      ...text(0, 10, "inside"),
      [OPS.paintFormXObjectEnd, []],
    ]);

    const result = await readPage(page);

    expect(result.words).toEqual([expect.objectContaining({ x0: 0, text: "inside" })]);
  });

  it("Clips an underline to the visible region", async () => {
    const page = pageWith([
      [OPS.save, []],
      [OPS.constructPath, [[OPS.rectangle], [0, 0, 50, 20]]],
      [OPS.clip, []],
      [OPS.endPath, []],
      ...text(0, 10, "__________", 1000),
      [OPS.restore, []],
    ]);

    const result = await readPage(page);

    expect(result.runs).toEqual([
      expect.objectContaining({ x0: 0, x1: 50, text: "_____" }),
    ]);
  });

  it("keeps overlapping text objects as separate words", async () => {
    const page = pageWith([
      ...text(0, 10, "Label"),
      ...text(100, 10, "_____", 1000),
      ...text(30, 10, "Value"),
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["Label", "Value", "_____"]);
  });

  it("keeps separated underscore text objects as separate runs", async () => {
    const page = pageWith([...text(0, 10, "____", 1000), ...text(50, 10, "____", 1000)]);

    const result = await readPage(page);

    expect(result.runs).toEqual([
      expect.objectContaining({ x0: 0, x1: 40, text: "____" }),
      expect.objectContaining({ x0: 50, x1: 90, text: "____" }),
    ]);
  });

  it("keeps spaces between underscore text objects in one run", async () => {
    const page = pageWith([
      ...text(0, 10, "__", 1000),
      ...text(20, 10, " ", 1000),
      ...text(50, 10, "__", 1000),
    ]);

    const result = await readPage(page);

    expect(result.runs).toEqual([expect.objectContaining({ x0: 0, x1: 70, text: "____" })]);
  });

  it("restores text spacing with the graphics state", async () => {
    const page = pageWith([
      [OPS.save, []],
      [OPS.setCharSpacing, [20]],
      [OPS.restore, []],
      ...text(0, 10, "word"),
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["word"]);
  });

  it("Splits words at spacing changes", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [[...glyphs("Correction"), -283.5, ...glyphs("of")]]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["Correction", "of"]);
  });

  it("joins same-size fragments with sub-point overlap", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs("re-")]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 14.88, 10]],
      [OPS.showText, [glyphs("enter")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["re-enter"]);
  });

  it("Splits an overlapping text fragment", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs("SNA (")]],
      [OPS.setFont, ["font", 5]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 24.9, 10]],
      [OPS.showText, [glyphs("o")]],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 27.4, 10]],
      [OPS.showText, [glyphs(")")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["SNA", "(", "o)"]);
  });

  it("joins a smaller fragment attached to an underscore word", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs("____.")]],
      [OPS.beginText, []],
      [OPS.setFont, ["font", 5]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 25, 11]],
      [OPS.showText, [glyphs("2")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["____.2"]);
  });

  it("starts a word at a smaller absolutely positioned fragment", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs("study,")]],
      [OPS.setFont, ["font", 5]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 30, 11]],
      [OPS.showText, [glyphs("1")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["study,", "1"]);
  });

  it("Joins adjacent glyphs across inferred lines", async () => {
    const page = pageWith([
      ...text(100, 2.5, "A"),
      [OPS.beginText, []],
      [OPS.setFont, ["font", 6]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 8.5]],
      [OPS.showText, [glyphs("o")]],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 3, 12.5]],
      [OPS.showText, [glyphs(")")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["A", "o)"]);
  });

  it("Joins fragments repositioned by moveText", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.setCharSpacing, [0.5]],
      [OPS.showText, [glyphs("Measurement")]],
      [OPS.moveText, [55, 0]],
      [OPS.showText, [glyphs("s")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["Measurements"]);
  });

  it("does not merge adjacent rows through a tall glyph", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs("__", 1000)]],
      [OPS.setFont, ["font", 20]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 20, 10]],
      [OPS.showText, [glyphs("_", 1000)]],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 40, 20]],
      [OPS.showText, [glyphs("__", 1000)]],
    ]);

    const result = await readPage(page);

    expect(result.runs).toEqual([
      expect.objectContaining({ x0: 0, x1: 40, text: "___" }),
      expect.objectContaining({ x0: 40, x1: 60, text: "__" }),
    ]);
  });

  it("keeps kerning adjustments inside a word", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [[...glyphs("birt"), -50, ...glyphs("h")]]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["birth"]);
  });

  it("recovers a soft hyphen from its PDF.js placeholder", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [[{ unicode: "A", width: 500, isSpace: false, isInFont: true }]]],
      [OPS.showText, [[{ unicode: "-", width: 500, isSpace: false, isInFont: true }]]],
      [OPS.beginMarkedContentProps, ["Span", null]],
      [OPS.moveText, [1.6, 0]],
      [OPS.showText, [[{ unicode: " ", width: 256, isSpace: false, isInFont: false }]]],
      [OPS.endMarkedContent, []],
      [OPS.nextLine, []],
      [OPS.showText, [[{ unicode: "B", width: 500, isSpace: false, isInFont: true }]]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["A-­B"]);
  });

  it.each(["–", "—"])("recovers a soft hyphen after %s", async (dash) => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs(`A${dash}`)]],
      [OPS.beginMarkedContentProps, ["Span", null]],
      [OPS.showText, [[{ unicode: " ", width: 256, isSpace: false, isInFont: false }]]],
      [OPS.endMarkedContent, []],
      [OPS.showText, [glyphs("B")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual([`A${dash}­B`]);
  });

  it("keeps an ordinary placeholder outside marked content", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [glyphs("A-")]],
      [OPS.showText, [[{ unicode: " ", width: 256, isSpace: false, isInFont: false }]]],
      [OPS.showText, [glyphs("B")]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["A-", "B"]);
  });

  it("Preserves an unencoded space between fragments", async () => {
    const page = pageWith([
      [OPS.beginText, []],
      [OPS.setFont, ["font", 10]],
      [OPS.setTextMatrix, [1, 0, 0, 1, 0, 10]],
      [OPS.showText, [[{ unicode: "A", width: 500, isSpace: false, isInFont: true }]]],
      [OPS.showText, [[{ unicode: " ", width: 256, isSpace: false, isInFont: false }]]],
      [OPS.showText, [[{ unicode: "B", width: 500, isSpace: false, isInFont: true }]]],
    ]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["A", "B"]);
  });

  it("joins adjacent fragments split across text objects", async () => {
    const page = pageWith([...text(0, 10, "bir"), ...text(15.2, 10, "th")]);

    const result = await readPage(page);

    expect(result.words.map((word) => word.text)).toEqual(["birth"]);
  });
});
