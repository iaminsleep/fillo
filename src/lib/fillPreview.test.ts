

import { describe, expect, it } from "vitest";
import { alignItemsClass, fieldFontSizePx, fieldLineHeightPx, isMultilineField } from "./fillPreview";
import type { TemplateField } from "@/types";

const field = (over: Partial<TemplateField> = {}): TemplateField => ({
  id: "f",
  type: "text",
  x: 0,
  y: 0,
  width: 200,
  height: 20,
  required: false,
  multiline: false,
  style: {
    font_family: "handwriting",
    font_size: 13.4,
    font_weight: "normal",
    align: "left",
  },
  ...over,
});

describe("type size", () => {
  it("scales with the page zoom", () => {
    expect(fieldFontSizePx(field(), 2)).toBeCloseTo(26.8, 5);
    expect(fieldFontSizePx(field(), 0.5)).toBeCloseTo(6.7, 5);
  });

  it("Scales below the normal font size", () => {

    expect(fieldFontSizePx(field(), 0.4)).toBeLessThan(8);
  });
});

describe("line height", () => {
  it("Uses font size for single-line height", () => {
    expect(fieldLineHeightPx(field(), 1)).toBe(fieldFontSizePx(field(), 1));
  });

  it("Uses measured line pitch for multiline fields", () => {
    const block = field({ type: "multiline", multiline: true });
    block.style.line_height = 26;
    expect(fieldLineHeightPx(block, 1)).toBe(26);
    expect(fieldLineHeightPx(block, 2)).toBe(52);
  });

  it("Uses the default ratio without measured spacing", () => {
    const block = field({ type: "multiline", multiline: true });

    expect(fieldLineHeightPx(block, 1)).toBeCloseTo(13.4 / 0.72, 5);
  });

  it("does not widen a tight pitch to fit the type", () => {
    const block = field({ type: "multiline", multiline: true });
    block.style.line_height = 10;

    expect(fieldLineHeightPx(block, 1)).toBe(10);
  });
});

describe("recognising a block", () => {
  it("Supports both stored multiline formats", () => {
    expect(isMultilineField(field({ type: "multiline" }))).toBe(true);
    expect(isMultilineField(field({ multiline: true }))).toBe(true);
    expect(isMultilineField(field())).toBe(false);
  });
});

describe("placing what is not typeset", () => {

  it("follows the field's own alignment", () => {
    expect(alignItemsClass(field())).toBe("justify-start");
    expect(alignItemsClass(field({ style: { ...field().style, align: "center" } }))).toBe(
      "justify-center",
    );
    expect(alignItemsClass(field({ style: { ...field().style, align: "right" } }))).toBe(
      "justify-end",
    );
  });
});
