import { OPS } from "pdfjs-dist";
import type { PDFPageProxy } from "pdfjs-dist";
import { describe, expect, it } from "vitest";
import { drawnRules } from "./drawnRules";

type Operator = [number, unknown[]];
type Matrix = [number, number, number, number, number, number];

function pageWith(
  operators: Operator[],
  transform: Matrix = [1, 0, 0, 1, 0, 0],
  unrotatedTransform: Matrix = transform,
): PDFPageProxy {
  return {
    getOperatorList: async () => ({
      fnArray: operators.map(([fn]) => fn),
      argsArray: operators.map(([, args]) => args),
    }),
    getViewport: (options?: { rotation?: number }) => ({
      transform: options?.rotation === 0 ? unrotatedTransform : transform,
    }),
  } as unknown as PDFPageProxy;
}

describe("drawn PDF rules", () => {
  it("keeps horizontal edges of an open four-corner path", async () => {
    const page = pageWith([
      [
        OPS.constructPath,
        [
          [OPS.moveTo, OPS.lineTo, OPS.lineTo, OPS.lineTo],
          [0, 0, 100, 0, 100, 20, 0, 20],
        ],
      ],
      [OPS.fillStroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([
      { x0: 0, x1: 100, y: 0 },
      { x0: 0, x1: 100, y: 20 },
    ]);
  });

  it("does not turn a closed frame into two rules", async () => {
    const page = pageWith([
      [
        OPS.constructPath,
        [
          [OPS.moveTo, OPS.lineTo, OPS.lineTo, OPS.lineTo, OPS.closePath],
          [0, 0, 100, 0, 100, 20, 0, 20],
        ],
      ],
      [OPS.stroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([]);
  });

  it("keeps a straight segment that follows a curve", async () => {
    const page = pageWith([
      [
        OPS.constructPath,
        [
          [OPS.moveTo, OPS.curveTo, OPS.lineTo],
          [0, 0, 10, 20, 40, 20, 60, 20, 120, 20],
        ],
      ],
      [OPS.stroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 60, x1: 120, y: 20 }]);
  });

  it("applies a form transform to rules inside the form", async () => {
    const page = pageWith([
      [OPS.paintFormXObjectBegin, [[2, 0, 0, 2, 50, 50], [0, 0, 200, 200]]],
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [10, 20, 90, 20]]],
      [OPS.stroke, []],
      [OPS.paintFormXObjectEnd, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 70, x1: 230, y: 90 }]);
  });

  it("treats a missing form matrix as identity", async () => {
    const page = pageWith([
      [OPS.paintFormXObjectBegin, [null, [0, 0, 200, 200]]],
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [10, 20, 90, 20]]],
      [OPS.stroke, []],
      [OPS.paintFormXObjectEnd, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 10, x1: 90, y: 20 }]);
  });

  it("preserves an outer path across a form", async () => {
    const page = pageWith([
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [10, 20, 90, 20]]],
      [OPS.paintFormXObjectBegin, [[1, 0, 0, 1, 100, 0], [0, 0, 200, 200]]],
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [10, 40, 90, 40]]],
      [OPS.stroke, []],
      [OPS.paintFormXObjectEnd, []],
      [OPS.stroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([
      { x0: 110, x1: 190, y: 40 },
      { x0: 10, x1: 90, y: 20 },
    ]);
  });

  it("keeps a clipped path when it is also painted", async () => {
    const page = pageWith([
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [10, 20, 90, 20]]],
      [OPS.clip, []],
      [OPS.stroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 10, x1: 90, y: 20 }]);
  });

  it("drops a clipping path that is ended without paint", async () => {
    const page = pageWith([
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [10, 20, 90, 20]]],
      [OPS.clip, []],
      [OPS.endPath, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([]);
  });

  it("uses the transform active while constructing the path", async () => {
    const page = pageWith([
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [50, 100, 250, 100]]],
      [OPS.transform, [1, 0, 0, 1, 0, 50]],
      [OPS.stroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 50, x1: 250, y: 100 }]);
  });

  it("keeps a path across constructPath chunks", async () => {
    const page = pageWith([
      [OPS.constructPath, [[OPS.moveTo], [50, 100]]],
      [OPS.setLineWidth, [2]],
      [OPS.constructPath, [[OPS.lineTo], [250, 100]]],
      [OPS.stroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 50, x1: 250, y: 100 }]);
  });

  it("handles implicit close on a painted path", async () => {
    const page = pageWith([
      [OPS.constructPath, [[OPS.moveTo, OPS.lineTo, OPS.lineTo, OPS.lineTo], [0, 0, 100, 0, 100, 20, 0, 20]]],
      [OPS.closeStroke, []],
    ]);

    await expect(drawnRules(page)).resolves.toEqual([]);
  });

  it("uses unrotated page coordinates", async () => {
    const page = pageWith(
      [
        [OPS.constructPath, [[OPS.moveTo, OPS.lineTo], [50, 100, 250, 100]]],
        [OPS.stroke, []],
      ],
      [0, 1, -1, 0, 400, 0],
      [1, 0, 0, 1, 0, 0],
    );

    await expect(drawnRules(page)).resolves.toEqual([{ x0: 50, x1: 250, y: 100 }]);
  });
});
