import { describe, expect, it } from "vitest";
import { readableScale } from "./readableZoom";
import { defaultStyle, type TemplateField } from "@/types";

const field = (fontSize: number): TemplateField =>
  ({
    id: "f",
    x: 0,
    y: 0,
    width: 100,
    height: 20,
    type: "text",
    required: false,
    multiline: false,
    style: { ...defaultStyle(), font_size: fontSize },
  }) satisfies TemplateField;

describe("Readable zoom", () => {
  it("lifts a phone's fit-width view to something legible", () => {

    expect(readableScale(field(10), 0.64)).toBeCloseTo(1.6, 2);
  });

  it("Preserves an adequate zoom level", () => {

    expect(readableScale(field(10), 2)).toBeNull();
  });

  it("stops at the ceiling the zoom controls have", () => {

    expect(readableScale(field(4), 0.64)).toBe(2);
  });
});
