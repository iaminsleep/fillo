

import { describe, expect, it } from "vitest";
import {
  candidatesAfterDuplicate,
  candidatesAfterRemoval,
  candidatesAfterReorder,
  candidatesAfterRotation,
  keepAfterDuplicate,
  keepAfterRemoval,
  orderAfterMove,
  pageAfterRemoval,
  pagesAfterDuplicate,
  pagesAfterRemoval,
  pagesAfterReorder,
  pagesAfterRotation,
} from "./pageEdits";
import type { FieldCandidate, TemplatePage } from "@/types";

const page = (
  n: number,
  fieldIds: string[] = [],
  box: { x: number; y: number; width: number; height: number } = {
    x: 0,
    y: 0,
    width: 100,
    height: 20,
  },
  size: { width: number; height: number } = { width: 595, height: 842 },
): TemplatePage => ({
  page: n,
  width: size.width,
  height: size.height,
  fields: fieldIds.map((id) => ({
    id,
    type: "text",
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    required: false,
    multiline: false,
    style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
  })),
});

const candidate = (id: string, n: number): FieldCandidate => ({
  id,
  page: n,
  suggested_id: id,
  label: id,
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  confidence: 0.9,
  source: "underscore",
});

describe("pages", () => {
  const pages = [page(1, ["a"]), page(2, ["b"]), page(3, ["c"]), page(4, ["d"])];

  it("Renumbers remaining pages and preserves their fields", () => {
    const after = pagesAfterRemoval(pages, 2);
    expect(after.map(({ page, fields }) => [page, fields[0].id])).toEqual([
      [1, "a"],
      [2, "c"],
      [3, "d"],
    ]);
  });

  it("does not change the pages it was given", () => {
    const before = JSON.stringify(pages);
    pagesAfterRemoval(pages, 1);
    expect(JSON.stringify(pages)).toBe(before);
  });

  it("copes with a template that has no entry for every page", () => {

    expect(pagesAfterRemoval([page(1), page(4)], 2).map((p) => p.page)).toEqual([1, 3]);
  });
});

describe("suggestions", () => {
  it("shift with the pages they were found on", () => {
    const cands = [candidate("x", 1), candidate("y", 3), candidate("z", 4)];
    expect(candidatesAfterRemoval(cands, 2).map((c) => c.page)).toEqual([1, 2, 3]);
  });

  it("go with the page they were found on", () => {
    const cands = [candidate("x", 1), candidate("y", 2)];
    expect(candidatesAfterRemoval(cands, 2).map((c) => c.id)).toEqual(["x"]);
  });
});

describe("Page selection for deletion", () => {
  it("Returns every page except the deleted page", () => {
    expect(keepAfterRemoval(4, 2)).toEqual([1, 3, 4]);
    expect(keepAfterRemoval(4, 1)).toEqual([2, 3, 4]);
    expect(keepAfterRemoval(4, 4)).toEqual([1, 2, 3]);
  });

  it("Returns no remaining pages for a one-page deletion", () => {
    expect(keepAfterRemoval(1, 1)).toEqual([]);
  });
});

describe("where to look afterwards", () => {
  it("stays in the same place in the document", () => {

    expect(pageAfterRemoval(4, 2, 5)).toBe(3);
  });

  it("stays put when the page that went was later", () => {
    expect(pageAfterRemoval(2, 4, 5)).toBe(2);
  });

  it("Selects the previous page after deleting the last", () => {
    expect(pageAfterRemoval(5, 5, 5)).toBe(4);
    expect(pageAfterRemoval(1, 1, 1)).toBe(1);
  });
});

describe("turning a page", () => {

  const pages = [page(1, ["a"], { x: 10, y: 20, width: 100, height: 30 }, { width: 400, height: 600 })];

  it("turns the page over with it", () => {
    const [turned] = pagesAfterRotation(pages, 1, 90);
    expect(turned.width).toBe(600);
    expect(turned.height).toBe(400);
  });

  it("Rotates fields with the page", () => {
    const [turned] = pagesAfterRotation(pages, 1, 90);
    const f = turned.fields[0];

    expect(f).toMatchObject({ x: 600 - (20 + 30), y: 10, width: 30, height: 100 });
  });

  it("keeps a field inside the page it is on", () => {

    const low = [page(1, ["a"], { x: 20, y: 500, width: 60, height: 80 }, { width: 400, height: 600 })];
    for (const degrees of [90, 180, 270, -90]) {
      const [turned] = pagesAfterRotation(low, 1, degrees);
      const f = turned.fields[0];
      expect(f.x, `${degrees}°`).toBeGreaterThanOrEqual(0);
      expect(f.y, `${degrees}°`).toBeGreaterThanOrEqual(0);
      expect(f.x + f.width, `${degrees}°`).toBeLessThanOrEqual(turned.width);
      expect(f.y + f.height, `${degrees}°`).toBeLessThanOrEqual(turned.height);
    }
  });

  it("Restores coordinates after four rotations", () => {
    let current = pages;
    for (let i = 0; i < 4; i += 1) current = pagesAfterRotation(current, 1, 90);
    expect(current).toEqual(pages);
  });

  it("treats a turn the other way as three the usual way", () => {
    const back = pagesAfterRotation(pages, 1, -90);
    let forward = pages;
    for (let i = 0; i < 3; i += 1) forward = pagesAfterRotation(forward, 1, 90);
    expect(back).toEqual(forward);
  });

  it("leaves the other pages alone", () => {
    const two = [pages[0], page(2, ["b"])];
    expect(pagesAfterRotation(two, 1, 90)[1]).toEqual(two[1]);
  });

  it("turns suggestions on that page too", () => {
    const cands = [candidate("x", 1), candidate("y", 2)];
    const turned = candidatesAfterRotation(cands, 1, 90, 400, 600);
    expect(turned[0].x).not.toBe(cands[0].x);
    expect(turned[1]).toEqual(cands[1]);
  });
});

describe("rearranging pages", () => {
  const pages = [page(1, ["a"]), page(2, ["b"]), page(3, ["c"])];

  it("renumbers them by where they end up", () => {
    const after = pagesAfterReorder(pages, [3, 1, 2]);
    expect(after.map((p) => p.page)).toEqual([1, 2, 3]);
    expect(after.map((p) => p.fields[0].id)).toEqual(["c", "a", "b"]);
  });

  it("moves a page to where it was dropped", () => {
    expect(orderAfterMove(4, 1, 3)).toEqual([2, 3, 1, 4]);
    expect(orderAfterMove(4, 4, 1)).toEqual([4, 1, 2, 3]);
    expect(orderAfterMove(4, 2, 2)).toEqual([1, 2, 3, 4]);
  });

  it("takes suggestions along with their page", () => {
    const cands = [candidate("x", 3), candidate("y", 1)];
    const after = candidatesAfterReorder(cands, [3, 1, 2]);
    expect(after.find((c) => c.id === "x")!.page).toBe(1);
    expect(after.find((c) => c.id === "y")!.page).toBe(2);
  });
});

describe("duplicating a page", () => {
  const pages = [page(1, ["a"]), page(2, ["b"]), page(3, ["c"])];

  it("Includes the source page twice", () => {
    expect(keepAfterDuplicate(3, 2)).toEqual([1, 2, 2, 3]);
    expect(keepAfterDuplicate(3, 3)).toEqual([1, 2, 3, 3]);
  });

  it("puts the copy straight after the original", () => {
    expect(pagesAfterDuplicate(pages, 2).map((p) => p.page)).toEqual([1, 2, 3, 4]);
  });

  it("Copies fields with the page", () => {
    const after = pagesAfterDuplicate(pages, 2);
    expect(after[2].fields).toHaveLength(1);
  });

  it("Assigns new IDs to duplicate fields", () => {
    const after = pagesAfterDuplicate(pages, 2);
    const ids = after.flatMap((p) => p.fields.map((f) => f.id));

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("b");
  });

  it("Avoids existing IDs", () => {

    const taken = [page(1, ["b_copy"]), page(2, ["b"])];
    const ids = pagesAfterDuplicate(taken, 2).flatMap((p) => p.fields.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("b_copy_2");
  });

  it("shifts suggestions on later pages", () => {
    const cands = [candidate("x", 1), candidate("y", 3)];
    expect(candidatesAfterDuplicate(cands, 2).map((c) => c.page)).toEqual([1, 4]);
  });
});
