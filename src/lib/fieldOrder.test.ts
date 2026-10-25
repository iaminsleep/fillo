

import { describe, expect, it } from "vitest";
import { LINE_TOLERANCE, compareFields, fieldsInReadingOrder } from "./fieldOrder";
import type { TemplateField, TemplatePage } from "@/types";

const field = (id: string, x: number, y: number): TemplateField => ({
  id,
  type: "text",
  x,
  y,
  width: 100,
  height: 20,
  required: false,
  multiline: false,
  style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
});

const page = (n: number, fields: TemplateField[]): TemplatePage => ({
  page: n,
  width: 595,
  height: 842,
  fields,
});

const ids = (pages: TemplatePage[]) => fieldsInReadingOrder(pages).map((f) => f.id);

describe("reading order", () => {
  it("Sorts fields by vertical position", () => {
    const drawn = [field("bottom", 50, 500), field("top", 50, 100), field("middle", 50, 300)];
    expect(ids([page(1, drawn)])).toEqual(["top", "middle", "bottom"]);
  });

  it("goes left to right along a line", () => {
    const line = [field("right", 400, 100), field("left", 50, 100), field("middle", 200, 100)];
    expect(ids([page(1, line)])).toEqual(["left", "middle", "right"]);
  });

  it("Groups fields with nearly equal tops", () => {

    const wobbly = [field("second", 300, 100), field("first", 50, 100 + LINE_TOLERANCE - 1)];
    expect(ids([page(1, wobbly)])).toEqual(["first", "second"]);
  });

  it("Separates fields on different lines", () => {
    const stacked = [field("lower", 300, 100 + LINE_TOLERANCE + 1), field("upper", 50, 100)];
    expect(ids([page(1, stacked)])).toEqual(["upper", "lower"]);
  });

  it("Preserves page order", () => {
    const pages = [page(1, [field("p1", 50, 700)]), page(2, [field("p2", 50, 50)])];

    expect(ids(pages)).toEqual(["p1", "p2"]);
  });

  it("Preserves order for identical coordinates", () => {
    const same = [field("b", 50, 100), field("a", 50, 100)];
    expect(ids([page(1, same)])).toEqual(ids([page(1, [...same].reverse())]));
  });

  it("does not disturb the caller's array", () => {
    const fields = [field("b", 50, 300), field("a", 50, 100)];
    fieldsInReadingOrder([page(1, fields)]);
    expect(fields.map((f) => f.id)).toEqual(["b", "a"]);
  });
});

describe("comparing two fields", () => {
  it("answers consistently in both directions", () => {
    const a = field("a", 50, 100);
    const b = field("b", 300, 400);
    expect(Math.sign(compareFields(a, b))).toBe(-Math.sign(compareFields(b, a)));
  });
});
