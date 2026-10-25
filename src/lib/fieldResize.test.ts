import { describe, expect, it } from "vitest";
import { applyResize } from "./fieldResize";
import { defaultStyle, type TemplateField } from "@/types";

const PAGE_W = 600;
const PAGE_H = 800;

function field(over: Partial<TemplateField> = {}): TemplateField {
  return {
    id: "f1",
    type: "text",
    x: 100,
    y: 100,
    width: 200,
    height: 20,
    page: 1,
    style: defaultStyle(),
    ...over,
  } as TemplateField;
}

const resize = (
  f: TemplateField,
  handle: Parameters<typeof applyResize>[1],
  dx: number,
  dy: number,
  lock = false,
) => applyResize(f, handle, dx, dy, PAGE_W, PAGE_H, false, lock);

describe("type size follows height", () => {
  it("Resizes font with single-line field height", () => {
    const before = field().style.font_size;
    const after = resize(field(), "s", 0, 20).style?.font_size;
    expect(after).toBeGreaterThan(before);
  });

  it("Preserves multiline font size on resize", () => {
    for (const block of [field({ type: "multiline", height: 60 }), field({ multiline: true, height: 60 })]) {

      expect(resize(block, "s", 0, 40).style).toBeUndefined();
    }
  });

  it("Preserves height on width-only resize", () => {
    expect(resize(field(), "e", 40, 0).style).toBeUndefined();
  });
});

describe("shift keeps the proportions", () => {
  it("holds the shape when a corner is pulled", () => {
    const f = field();
    const r = resize(f, "se", 100, 0, true);
    expect(r.width / r.height).toBeCloseTo(f.width / f.height, 5);
  });

  it("Uses the dominant drag axis", () => {
    const f = field({ width: 100, height: 100 });

    const r = resize(f, "se", 60, 30, true);
    expect(r.width).toBeCloseTo(160, 5);
    expect(r.height).toBeCloseTo(160, 5);
  });

  it("Keeps the opposite corner anchored", () => {
    const f = field({ width: 100, height: 50 });
    const r = resize(f, "nw", -40, 0, true);

    expect(r.x + r.width).toBeCloseTo(f.x + f.width, 5);
    expect(r.y + r.height).toBeCloseTo(f.y + f.height, 5);
  });

  it("changes one side only when shift is not held", () => {
    const f = field();
    const r = resize(f, "se", 100, 0, false);
    expect(r.height).toBeCloseTo(f.height, 5);
  });
});

describe("Page boundaries", () => {
  it("cannot be dragged past the left edge", () => {
    expect(resize(field(), "w", -500, 0).x).toBe(0);
  });

  it("keeps a workable minimum size", () => {
    const r = resize(field(), "se", -1000, -1000);
    expect(r.width).toBeGreaterThanOrEqual(8);
    expect(r.height).toBeGreaterThanOrEqual(8);
  });
});
