import { describe, expect, it } from "vitest";
import { inkBounds } from "@/lib/trimToInk";

function alphaWith(
  width: number,
  height: number,
  ink: { x: number; y: number; w: number; h: number } | null,
) {
  const data = new Uint8ClampedArray(width * height * 4);
  if (!ink) return data;
  for (let y = ink.y; y < ink.y + ink.h; y += 1) {
    for (let x = ink.x; x < ink.x + ink.w; x += 1) {
      data[(y * width + x) * 4 + 3] = 255;
    }
  }
  return data;
}

describe("Signature bounds", () => {
  it("Crops to the ink and padding", () => {

    const box = inkBounds(alphaWith(600, 200, { x: 100, y: 40, w: 20, h: 10 }), 600, 200, 5);
    expect(box).toEqual({ x: 95, y: 35, width: 30, height: 20 });
  });

  it("does not run off the edge when the ink touches it", () => {
    const box = inkBounds(alphaWith(100, 50, { x: 0, y: 0, w: 10, h: 10 }), 100, 50, 8);

    expect(box).toEqual({ x: 0, y: 0, width: 18, height: 18 });
  });

  it("finds a single stroke pixel", () => {
    const box = inkBounds(alphaWith(50, 50, { x: 25, y: 25, w: 1, h: 1 }), 50, 50, 0);
    expect(box).toEqual({ x: 25, y: 25, width: 1, height: 1 });
  });

  it("Returns no bounds for an empty signature", () => {
    expect(inkBounds(alphaWith(400, 150, null), 400, 150)).toBeNull();
  });
});
