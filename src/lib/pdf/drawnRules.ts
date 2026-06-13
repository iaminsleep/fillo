import { OPS } from "pdfjs-dist";
import type { PDFPageProxy } from "pdfjs-dist";

const FLATNESS = 0.6;

const MIN_WIDTH = 40;

export interface Rule {
  x0: number;
  x1: number;

  y: number;
}

type Matrix = [number, number, number, number, number, number];
type Point = [number, number];

type Segment = {
  from: Point;
  to: Point;
  line: boolean;
};

type Subpath = {
  start: Point;
  current: Point;
  points: Point[];
  segments: Segment[];
  closed: boolean;
  hasCurve: boolean;
};

type Path = {
  subpaths: Subpath[];
  current: Subpath | null;
};

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const at = (m: Matrix, x: number, y: number): Point => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

const times = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

const emptyPath = (): Path => ({ subpaths: [], current: null });

const samePoint = (a: Point, b: Point): boolean => a[0] === b[0] && a[1] === b[1];

export async function drawnRules(page: PDFPageProxy): Promise<Rule[]> {
  const list = await page.getOperatorList();

  const base = page.getViewport({ scale: 1, rotation: 0 }).transform as Matrix;

  let ctm = base;
  const graphicsStack: Matrix[] = [];
  const forms: { ctm: Matrix; path: Path }[] = [];
  const out: Rule[] = [];
  let path = emptyPath();

  const point = (x: number, y: number): Point => at(ctm, x, y);
  const start = (p: Point): void => {
    const subpath: Subpath = {
      start: p,
      current: p,
      points: [p],
      segments: [],
      closed: false,
      hasCurve: false,
    };
    path.subpaths.push(subpath);
    path.current = subpath;
  };
  const lineTo = (p: Point): void => {
    const subpath = path.current;
    if (!subpath || subpath.closed) return;
    subpath.segments.push({ from: subpath.current, to: p, line: true });
    subpath.points.push(p);
    subpath.current = p;
  };
  const curveTo = (p: Point): void => {
    const subpath = path.current;
    if (!subpath || subpath.closed) return;
    subpath.segments.push({ from: subpath.current, to: p, line: false });
    subpath.hasCurve = true;
    subpath.current = p;
  };
  const closeCurrent = (): void => {
    const subpath = path.current;
    if (!subpath || subpath.closed) return;
    if (!samePoint(subpath.current, subpath.start)) {
      subpath.segments.push({ from: subpath.current, to: subpath.start, line: true });
    }
    subpath.closed = true;
  };
  const addRectangle = (x: number, y: number, width: number, height: number): void => {
    const a = point(x, y);
    const b = point(x + width, y);
    const c = point(x + width, y + height);
    const d = point(x, y + height);
    start(a);
    lineTo(b);
    lineTo(c);
    lineTo(d);
    closeCurrent();
  };

  const rulesFor = (subpath: Subpath): Rule[] => {
    if (
      subpath.closed &&
      !subpath.hasCurve &&
      subpath.points.length === 4 &&
      isAxisAligned(subpath.points)
    ) {
      const ys = subpath.points.map(([, y]) => y);
      const height = Math.max(...ys) - Math.min(...ys);
      if (height <= FLATNESS * 3) {
        const xs = subpath.points.map(([x]) => x);
        const left = Math.min(...xs);
        const right = Math.max(...xs);
        if (right - left >= MIN_WIDTH) {
          return [{ x0: left, x1: right, y: (Math.min(...ys) + Math.max(...ys)) / 2 }];
        }
      }

      return [];
    }

    return subpath.segments
      .filter((segment) => segment.line)
      .map(({ from, to }) => ruleFromSegment(from, to))
      .filter((rule): rule is Rule => rule !== null);
  };

  const paint = (close: boolean): void => {
    if (close) closeCurrent();
    for (const subpath of path.subpaths) out.push(...rulesFor(subpath));
    path = emptyPath();
  };

  const paints = new Set<number>([
    OPS.stroke,
    OPS.closeStroke,
    OPS.fill,
    OPS.eoFill,
    OPS.fillStroke,
    OPS.eoFillStroke,
    OPS.closeFillStroke,
    OPS.closeEOFillStroke,
  ]);

  for (let i = 0; i < list.fnArray.length; i += 1) {
    const fn = list.fnArray[i];
    const args = list.argsArray[i];

    if (paints.has(fn)) {
      paint(fn === OPS.closeStroke || fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke);
      continue;
    }
    if (fn === OPS.endPath) {
      path = emptyPath();
      continue;
    }
    if (fn === OPS.clip || fn === OPS.eoClip) continue;
    if (fn === OPS.save) {
      graphicsStack.push(ctm);
      continue;
    }
    if (fn === OPS.restore) {
      ctm = graphicsStack.pop() ?? base;
      continue;
    }
    if (fn === OPS.transform) {
      ctm = times(args as Matrix, ctm);
      continue;
    }
    if (fn === OPS.paintFormXObjectBegin) {
      forms.push({ ctm, path });
      ctm = times((args as [Matrix | null, unknown])[0] ?? IDENTITY, ctm);
      path = emptyPath();
      continue;
    }
    if (fn === OPS.paintFormXObjectEnd) {
      const form = forms.pop();
      ctm = form?.ctm ?? base;
      path = form?.path ?? emptyPath();
      continue;
    }
    if (fn !== OPS.constructPath) continue;

    const [ops, coords] = args as [number[], number[]];
    let read = 0;
    for (const op of ops) {
      if (op === OPS.moveTo) {
        start(point(coords[read], coords[read + 1]));
        read += 2;
      } else if (op === OPS.lineTo) {
        lineTo(point(coords[read], coords[read + 1]));
        read += 2;
      } else if (op === OPS.curveTo) {
        curveTo(point(coords[read + 4], coords[read + 5]));
        read += 6;
      } else if (op === OPS.curveTo2 || op === OPS.curveTo3) {
        curveTo(point(coords[read + 2], coords[read + 3]));
        read += 4;
      } else if (op === OPS.closePath) {
        closeCurrent();
      } else if (op === OPS.rectangle) {
        addRectangle(coords[read], coords[read + 1], coords[read + 2], coords[read + 3]);
        read += 4;
      }
    }
  }
  return out;
}

function ruleFromSegment(from: Point, to: Point): Rule | null {
  if (Math.abs(from[1] - to[1]) > FLATNESS) return null;
  const x0 = Math.min(from[0], to[0]);
  const x1 = Math.max(from[0], to[0]);
  if (x1 - x0 < MIN_WIDTH) return null;
  return { x0, x1, y: (from[1] + to[1]) / 2 };
}

function isAxisAligned(corners: Point[]): boolean {
  if (corners.length !== 4) return false;
  const [a, b, c, d] = corners;
  const rect = (p: Point, q: Point) =>
    Math.abs(p[0] - q[0]) < 0.01 || Math.abs(p[1] - q[1]) < 0.01;
  return rect(a, b) && rect(b, c) && rect(c, d) && rect(d, a);
}
