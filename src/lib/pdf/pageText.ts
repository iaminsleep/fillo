import { OPS } from "pdfjs-dist";
import type { PDFPageProxy } from "pdfjs-dist";

const UNDERSCORES = new Set("_.…·-");
const SOFT_HYPHEN = "­";

const MIN_RUN_WIDTH = 10;

const TEXT_OBJECT_JOIN_TOLERANCE = 5;
const WORD_GAP_RATIO = 0.15;
const POSITION_TOLERANCE = 0.5;
const SMALL_FRAGMENT_RATIO = 0.75;

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  text: string;
}

export interface PageText {
  words: Box[];
  marks: Box[];
  runs: Box[];
}

type Matrix = [number, number, number, number, number, number];
type Point = [number, number];

interface ClipRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const times = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

const at = (m: Matrix, x: number, y: number): [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

const boundsOf = (points: Point[]): ClipRect => ({
  x0: Math.min(...points.map(([x]) => x)),
  y0: Math.min(...points.map(([, y]) => y)),
  x1: Math.max(...points.map(([x]) => x)),
  y1: Math.max(...points.map(([, y]) => y)),
});

const overlaps = (a: ClipRect, b: ClipRect): boolean =>
  a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;

function clipRects([ops, coords]: [number[], number[]], ctm: Matrix): ClipRect[] | null {
  if (ops.some((op) => op !== OPS.rectangle)) return null;
  return ops.map((_, index) => {
    const [x, y, width, height] = coords.slice(index * 4, index * 4 + 4);
    return boundsOf([
      at(ctm, x, y),
      at(ctm, x + width, y),
      at(ctm, x + width, y + height),
      at(ctm, x, y + height),
    ]);
  });
}

interface Face {
  ascent: number;
  descent: number;
}

const SUBSTITUTE: Face = { ascent: 1.053, descent: -0.281 };

interface GraphicsState {
  ctm: Matrix;
  clips: ClipRect[][];
  face: Face;
  size: number;
  charSpacing: number;
  wordSpacing: number;
  hScale: number;
  rise: number;
  leading: number;
}

type Shown = number | {
  unicode?: string;
  width?: number;
  isSpace?: boolean;
  isInFont?: boolean;
};

interface Glyph extends Box {

  line: number;

  textObject: number;
  textMatrix: number;
}

export async function readPage(page: PDFPageProxy): Promise<PageText> {
  const list = await page.getOperatorList();
  const base = page.getViewport({ scale: 1, rotation: 0 }).transform as Matrix;

  let ctm = base;
  const forms: Matrix[] = [];
  let clips: ClipRect[][] = [];
  const stack: GraphicsState[] = [];
  let pathRects: ClipRect[] | null = null;

  let tm: Matrix = IDENTITY;
  let tlm: Matrix = IDENTITY;
  let face: Face = { ascent: 0.75, descent: -0.25 };
  let size = 0;
  let charSpacing = 0;
  let wordSpacing = 0;
  let hScale = 1;
  let rise = 0;
  let leading = 0;
  let textObject = 0;
  let textMatrix = 0;
  let markedContentDepth = 0;
  let previousText = "";

  const glyphs: Glyph[] = [];

  const show = (items: Shown[]): void => {
    for (const item of items) {
      if (typeof item === "number") {

        tm = times([1, 0, 0, 1, (-item / 1000) * size * hScale, 0], tm);
        continue;
      }
      const rawText = item.unicode ?? "";

      const softHyphen =
        markedContentDepth > 0 &&
        items.length === 1 &&
        rawText === " " &&
        item.isSpace === false &&
        item.isInFont === false &&
        /[\p{L}\p{N}][-‐‑‒–—―]$/u.test(previousText);
      const text = softHyphen ? SOFT_HYPHEN : rawText;
      const width = ((item.width ?? 0) / 1000) * size;
      const isSpace = item.isSpace ?? text === " ";

      if (text) {
        const box = times(tm, ctm);
        const bottom = face.descent * size + rise;
        const top = face.ascent * size + rise;
        const corners: Point[] = [
          at(box, 0, bottom),
          at(box, width, bottom),
          at(box, width, top),
          at(box, 0, top),
        ];
        const bounds = boundsOf(corners);
        const stroke = boundsOf(corners.slice(0, 2));
        const visible = clips.every((region) =>
          region.some((clip) => overlaps(UNDERSCORES.has(text) ? stroke : bounds, clip)),
        );
        if (visible) {
          glyphs.push({ ...bounds, text, line: 0, textObject, textMatrix });
        }
      }
      previousText = rawText.trim()
        ? [...previousText, ...rawText].slice(-2).join("")
        : "";
      const advance = (width + charSpacing + (isSpace ? wordSpacing : 0)) * hScale;
      tm = times([1, 0, 0, 1, advance, 0], tm);
    }
  };

  for (let i = 0; i < list.fnArray.length; i += 1) {
    const fn = list.fnArray[i];
    const args = list.argsArray[i];
    switch (fn) {
      case OPS.save:
        stack.push({
          ctm,
          clips: [...clips],
          face,
          size,
          charSpacing,
          wordSpacing,
          hScale,
          rise,
          leading,
        });
        break;
      case OPS.restore: {
        const state = stack.pop();
        ctm = state?.ctm ?? base;
        clips = state?.clips ?? [];
        face = state?.face ?? face;
        size = state?.size ?? size;
        charSpacing = state?.charSpacing ?? 0;
        wordSpacing = state?.wordSpacing ?? 0;
        hScale = state?.hScale ?? 1;
        rise = state?.rise ?? 0;
        leading = state?.leading ?? 0;
        break;
      }
      case OPS.transform:
        ctm = times(args as Matrix, ctm);
        break;
      case OPS.beginMarkedContent:
      case OPS.beginMarkedContentProps:
        markedContentDepth += 1;
        break;
      case OPS.endMarkedContent:
        markedContentDepth = Math.max(0, markedContentDepth - 1);
        break;
      case OPS.paintFormXObjectBegin:
        forms.push(ctm);
        ctm = times((args as [Matrix | null, ClipRect])[0] ?? IDENTITY, ctm);
        break;
      case OPS.paintFormXObjectEnd:
        ctm = forms.pop() ?? base;
        break;
      case OPS.constructPath:
        pathRects = clipRects(args as [number[], number[]], ctm);
        break;
      case OPS.clip:
      case OPS.eoClip:
        if (pathRects?.length) clips = [...clips, pathRects];
        break;
      case OPS.endPath:
      case OPS.stroke:
      case OPS.closeStroke:
      case OPS.fill:
      case OPS.eoFill:
      case OPS.fillStroke:
      case OPS.eoFillStroke:
      case OPS.closeFillStroke:
      case OPS.closeEOFillStroke:
        pathRects = null;
        break;
      case OPS.beginText:
        textObject += 1;
        tm = IDENTITY;
        tlm = IDENTITY;
        break;
      case OPS.setFont: {
        const [ref, points] = args as [string, number];
        size = points;
        try {
          const loaded = page.commonObjs.get(ref) as
            | (Face & {
                data?: unknown;
                bbox?: [number, number, number, number];
                fallbackName?: string;
              })
            | null;
          const useBounds =
            loaded?.fallbackName === "serif" && loaded.bbox?.[2] === 2046;
          const ascent =
            useBounds && loaded?.bbox
              ? Math.max(loaded.ascent, loaded.bbox[3] / 1000)
              : loaded?.ascent;
          const descent =
            useBounds && loaded?.bbox
              ? Math.min(loaded.descent, loaded.bbox[1] / 1000)
              : loaded?.descent;

          face = loaded?.data
            ? { ascent: ascent ?? SUBSTITUTE.ascent, descent: descent ?? SUBSTITUTE.descent }
            : SUBSTITUTE;
        } catch {

          face = SUBSTITUTE;
        }
        break;
      }
      case OPS.setTextMatrix:
        textMatrix += 1;
        tm = args as Matrix;
        tlm = tm;
        break;
      case OPS.setCharSpacing:
        charSpacing = args[0] as number;
        break;
      case OPS.setWordSpacing:
        wordSpacing = args[0] as number;
        break;
      case OPS.setHScale:
        hScale = (args[0] as number) / 100;
        break;
      case OPS.setTextRise:
        rise = args[0] as number;
        break;
      case OPS.setLeading:
        leading = args[0] as number;
        break;
      case OPS.setLeadingMoveText:
        leading = -(args[1] as number);
        tlm = times([1, 0, 0, 1, args[0] as number, args[1] as number], tlm);
        tm = tlm;
        break;
      case OPS.moveText:
        tlm = times([1, 0, 0, 1, args[0] as number, args[1] as number], tlm);
        tm = tlm;
        break;
      case OPS.nextLine:
        tlm = times([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm;
        break;
      case OPS.showText:
        show(args[0] as Shown[]);
        break;
      case OPS.nextLineShowText:
        tlm = times([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm;
        show(args[0] as Shown[]);
        break;
      default:
        break;
    }
  }

  const placed = intoLines(glyphs);
  return { words: wordsFrom(glyphs), marks: marksFrom(placed), runs: runsFrom(glyphs) };
}

function intoLines(glyphs: Glyph[]): Glyph[] {
  const byRow = [...glyphs].sort((a, b) => centre(a) - centre(b) || a.x0 - b.x0);
  let line = 0;
  let low = Number.NaN;
  let high = Number.NaN;
  for (const glyph of byRow) {

    const overlap = Math.min(high, glyph.y1) - Math.max(low, glyph.y0);
    const shorter = Math.min(high - low, glyph.y1 - glyph.y0);
    if (Number.isNaN(low) || overlap < shorter / 2) {
      line += 1;
      low = glyph.y0;
      high = glyph.y1;
    }
    glyph.line = line;
  }
  return byRow.sort((a, b) => a.line - b.line || a.x0 - b.x0);
}

const centre = (box: Box) => (box.y0 + box.y1) / 2;

function marksFrom(glyphs: Glyph[]): Box[] {
  return glyphs
    .filter((g) => g.text.trim() && !UNDERSCORES.has(g.text))
    .map(({ x0, y0, x1, y1, text }) => ({ x0, y0, x1, y1, text }));
}

function runsFrom(glyphs: Glyph[]): Box[] {
  const out: Box[] = [];
  let run: Glyph[] = [];
  let line = -1;
  let bridgedBySpace = false;

  const flush = () => {
    if (run.length === 0) return;
    const x0 = Math.min(...run.map((g) => g.x0));
    const x1 = Math.max(...run.map((g) => g.x1));
    if (x1 - x0 >= MIN_RUN_WIDTH) {
      out.push({
        x0,
        y0: Math.min(...run.map((g) => g.y0)),
        x1,
        y1: Math.max(...run.map((g) => g.y1)),
        text: "_".repeat(run.length),
      });
    }
    run = [];
    bridgedBySpace = false;
  };

  for (const glyph of glyphs) {
    if (glyph.line !== line) {
      flush();
      line = glyph.line;
    }
    if (UNDERSCORES.has(glyph.text)) {
      const previous = run.at(-1);
      const objectGap = previous ? glyph.x0 - previous.x1 : 0;
      if (
        previous &&
        !bridgedBySpace &&
        glyph.textObject !== previous.textObject &&
        Math.abs(objectGap) > TEXT_OBJECT_JOIN_TOLERANCE
      ) {
        flush();
      }
      run.push(glyph);
      bridgedBySpace = false;
    }

    else if (!glyph.text.trim()) bridgedBySpace = run.length > 0;
    else flush();
  }
  flush();
  return sorted(out);
}

function wordsFrom(glyphs: Glyph[]): Box[] {
  const out: Box[] = [];
  let word: Glyph[] = [];
  let line = -1;
  let textObject = -1;

  const flush = () => {
    if (word.length === 0) return;
    const text = word.map((g) => g.text).join("");
    if (text.trim()) {
      out.push({
        x0: Math.min(...word.map((g) => g.x0)),
        y0: Math.min(...word.map((g) => g.y0)),
        x1: Math.max(...word.map((g) => g.x1)),
        y1: Math.max(...word.map((g) => g.y1)),
        text,
      });
    }
    word = [];
  };

  for (const glyph of glyphs) {
    if (!glyph.text.trim()) {
      flush();
      continue;
    }
    const previous = word.at(-1);
    const objectGap = previous ? glyph.x0 - previous.x1 : 0;
    const separateObject =
      glyph.textObject !== textObject && Math.abs(objectGap) > TEXT_OBJECT_JOIN_TOLERANCE;
    const repositioned =
      previous &&
      glyph.textMatrix !== previous.textMatrix &&
      objectGap < -POSITION_TOLERANCE;
    const containsBlank = word.filter((item) => UNDERSCORES.has(item.text)).length >= 3;
    const smallerFragment =
      previous &&
      glyph.textMatrix !== previous.textMatrix &&
      !containsBlank &&
      glyph.y1 - glyph.y0 < (previous.y1 - previous.y0) * SMALL_FRAGMENT_RATIO;
    const verticalOverlap = previous
      ? Math.min(previous.y1, glyph.y1) - Math.max(previous.y0, glyph.y0)
      : 0;
    const sameVisualLine =
      previous &&
      verticalOverlap >= Math.min(previous.y1 - previous.y0, glyph.y1 - glyph.y0) / 2;
    const differentLine = previous && glyph.line !== line && !sameVisualLine;
    const wordGap =
      previous &&
      glyph.textObject === textObject &&
      objectGap > Math.min(previous.y1 - previous.y0, glyph.y1 - glyph.y0) * WORD_GAP_RATIO;
    if (differentLine || separateObject || repositioned || smallerFragment || wordGap) flush();
    line = glyph.line;
    textObject = glyph.textObject;
    word.push(glyph);
  }
  flush();
  return sorted(out);
}

const sorted = (boxes: Box[]): Box[] =>
  [...boxes].sort((a, b) => round(a.y0) - round(b.y0) || a.x0 - b.x0);

const round = (value: number) => Math.round(value * 10) / 10;
