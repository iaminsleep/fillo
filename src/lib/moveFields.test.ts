import { describe, expect, it } from "vitest";
import { moveFields } from "./moveFields";
import { defaultStyle, type TemplateField } from "@/types";

const PAGE_W = 595;
const PAGE_H = 842;

function field(id: string, x: number, y: number, w = 100, h = 20): TemplateField {
  return { id, type: "text", x, y, width: w, height: h, style: defaultStyle(), required: false, multiline: false };
}

describe("moving a selection", () => {
  it("moves every field by the same offset", () => {
    const a = field("a", 100, 100);
    const b = field("b", 300, 200);
    const moved = moveFields([a, b], "a", 40, 20, PAGE_W, PAGE_H, false);
    expect(moved.a).toEqual({ x: 140, y: 120 });
    expect(moved.b).toEqual({ x: 340, y: 220 });
  });

  it("keeps the gaps when the group is stopped by an edge", () => {
    const a = field("a", 100, 100);
    const b = field("b", 400, 100);

    const moved = moveFields([a, b], "a", 400, 0, PAGE_W, PAGE_H, false);
    expect(moved.b.x - moved.a.x).toBe(300);
    expect(moved.b.x + 100).toBe(PAGE_W);
  });

  it("does the same against the left edge", () => {
    const a = field("a", 40, 100);
    const b = field("b", 240, 100);
    const moved = moveFields([a, b], "b", -400, 0, PAGE_W, PAGE_H, false);
    expect(moved.a.x).toBe(0);
    expect(moved.b.x - moved.a.x).toBe(200);
  });

  it("Snaps selected fields as a group", () => {

    const a = field("a", 101, 100);
    const b = field("b", 302, 100);
    const moved = moveFields([a, b], "a", 3, 0, PAGE_W, PAGE_H, true);

    expect(moved.a.x % 2.5).toBeCloseTo(0, 6);
    expect(moved.b.x - moved.a.x).toBeCloseTo(201, 6);
  });

  it("Preserves pointer position without snapping", () => {
    const a = field("a", 101, 100);
    const moved = moveFields([a], "a", 3.3, 0, PAGE_W, PAGE_H, false);
    expect(moved.a.x).toBeCloseTo(104.3, 6);
  });

  it("never lets a field leave the page, snapped or not", () => {
    const a = field("a", 560, 830);
    const moved = moveFields([a], "a", 500, 500, PAGE_W, PAGE_H, true);
    expect(moved.a.x).toBeLessThanOrEqual(PAGE_W - 100);
    expect(moved.a.y).toBeLessThanOrEqual(PAGE_H - 20);
    expect(moved.a.x).toBeGreaterThanOrEqual(0);
    expect(moved.a.y).toBeGreaterThanOrEqual(0);
  });

  it("Returns no changes for an empty selection", () => {
    expect(moveFields([], "a", 10, 10, PAGE_W, PAGE_H, true)).toEqual({});
  });
});
