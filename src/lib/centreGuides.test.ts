import { describe, expect, it } from "vitest";
import { boundsOf, centreGuides } from "./centreGuides";

const PAGE_W = 595;
const PAGE_H = 842;
const TOL = 4;

function centredAt(cx: number, cy: number) {
  return { x: cx - 50, y: cy - 10, width: 100, height: 20 };
}

describe("Center guides", () => {
  it("Hides guides outside the center tolerance", () => {
    const g = centreGuides(centredAt(100, 100), PAGE_W, PAGE_H, TOL);
    expect(g.vertical).toBe(false);
    expect(g.horizontal).toBe(false);
    expect(g).toMatchObject({ dx: 0, dy: 0 });
  });

  it("Snaps horizontally within tolerance", () => {
    const g = centreGuides(centredAt(PAGE_W / 2 + 3, 100), PAGE_W, PAGE_H, TOL);
    expect(g.vertical).toBe(true);
    expect(g.horizontal).toBe(false);
    expect(g.dx).toBeCloseTo(-3, 6);
    expect(g.dy).toBe(0);
  });

  it("Skips snapping just outside tolerance", () => {
    const g = centreGuides(centredAt(PAGE_W / 2 + 5, 100), PAGE_W, PAGE_H, TOL);
    expect(g.vertical).toBe(false);
    expect(g.dx).toBe(0);
  });

  it("Shows only the horizontal guide", () => {
    const g = centreGuides(centredAt(100, PAGE_H / 2 - 2), PAGE_W, PAGE_H, TOL);
    expect(g.horizontal).toBe(true);
    expect(g.vertical).toBe(false);
    expect(g.dy).toBeCloseTo(2, 6);
  });

  it("show both at the centre of the page", () => {
    const g = centreGuides(centredAt(PAGE_W / 2, PAGE_H / 2), PAGE_W, PAGE_H, TOL);
    expect(g).toEqual({ vertical: true, horizontal: true, dx: 0, dy: 0 });
  });

  it("Disables guides at zero tolerance", () => {
    const g = centreGuides(centredAt(PAGE_W / 2, PAGE_H / 2), PAGE_W, PAGE_H, 0);
    expect(g.vertical).toBe(false);
    expect(g.horizontal).toBe(false);
  });

  it("measure a group by the box around all of it", () => {
    const bounds = boundsOf([
      { x: 100, y: 100, width: 100, height: 20 },
      { x: 300, y: 200, width: 100, height: 20 },
    ])!;
    expect(bounds).toEqual({ x: 100, y: 100, width: 300, height: 120 });

    const g = centreGuides(bounds, 500, 320, TOL);
    expect(g).toEqual({ vertical: true, horizontal: true, dx: 0, dy: 0 });
  });

  it("have no box for an empty selection", () => {
    expect(boundsOf([])).toBeNull();
  });
});
