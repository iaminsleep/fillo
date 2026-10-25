import { describe, expect, it } from "vitest";
import {
  baselineY,
  clipSingleLine,
  cssBaseline,
  fitFontSize,
  linePitch,
  normaliseRect,
  wrapLines,
  type FontMetrics,
} from "./layout";
import type { TemplateField } from "@/types";

const font: FontMetrics = {
  ascender: 0.9,
  descender: -0.25,
  widthOf: (text, size) => text.length * size * 0.5,
};

const field = (style: Partial<TemplateField["style"]> = {}): TemplateField =>
  ({
    id: "x",
    type: "text",
    x: 10,
    y: 20,
    width: 200,
    height: 24,
    required: false,
    multiline: false,
    style: { font_family: "arial", font_size: 12, font_weight: "normal", align: "left", ...style },
  }) as TemplateField;

const rect = { x0: 10, y0: 20, x1: 210, y1: 44 };

describe("PDF layout", () => {
  it("Shrinks text only when needed", () => {
    expect(fitFontSize(font, rect, 12)).toBeCloseTo(12, 9);
    expect(fitFontSize(font, { x0: 0, y0: 0, x1: 100, y1: 10 }, 40)).toBeCloseTo(8, 9);
  });

  it("puts the baseline where a CSS line box would", () => {
    expect(cssBaseline(font, 100, 20, 12)).toBeCloseTo(113.9, 9);
    expect(baselineY(font, rect, 12)).toBeCloseTo(35.9, 9);
  });

  it("Uses measured line pitch or font size", () => {
    expect(linePitch(field())).toBeCloseTo(16.666666666666668, 9);
    expect(linePitch(field({ line_height: 21 }))).toBe(21);
  });

  it("wraps to the available width", () => {
    expect(wrapLines(font, "one two red blue green", 12, 60)).toEqual([
      "one two",
      "red blue",
      "green",
    ]);

    expect(wrapLines(font, "extraordinarilyelongatedterm", 12, 30)).toEqual([
      "extra",
      "ordin",
      "arily",
      "elong",
      "atedt",
      "erm",
    ]);
    expect(wrapLines(font, "one\ntwo", 12, 100)).toEqual(["one", "two"]);
  });

  it("clips one line at the same character", () => {
    expect(clipSingleLine(font, "abcdefghij", 30, 12)).toBe("abcde");
    expect(clipSingleLine(font, "short", 1000, 12)).toBe("short");
  });
});

describe("Empty layout area", () => {
  it("Rejects the unsupported layout", () => {
    const page = { x0: 0, y0: 0, x1: 595, y1: 842 };
    expect(normaliseRect(page, field())).toEqual(rect);

    expect(normaliseRect(page, { ...field(), width: 1 })).toBeNull();
    expect(normaliseRect(page, { ...field(), height: 1 })).toBeNull();

    expect(normaliseRect(page, { ...field(), x: 700 })).toBeNull();
  });
});
