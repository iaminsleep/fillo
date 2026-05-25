import { RUSSIAN_YES } from "@/i18n/documentLanguage";
import fontkit from "@cantoo/fontkit";
import {
  degrees,
  PDFDocument,
  rgb,
  TextRenderingMode,
  type PDFFont,
  type PDFPage,
} from "@cantoo/pdf-lib";
import { checkboxMark, formatFieldDate } from "@/lib/fieldFormat";
import { isMultilineField } from "@/lib/fillPreview";
import { glyphJitter, handEnabled } from "@/lib/pdf/handwriting";
import {
  baselineY,
  clipSingleLine,
  cssBaseline,
  fitFontSize,
  height,
  linePitch,
  normaliseRect,
  wrapLines,
  width,
  type FontMetrics,
  type Rect,
} from "@/lib/pdf/layout";
import { supportsHandJitter, type Hand, type TemplateDocument, type TemplateField } from "@/types";

const SLANT = 0.21;

const UNDERLINE_DROP = 0.12;
const STRIKE_RISE = 0.28;
const RULE_WEIGHT = 0.055;

const EMBOLDEN = 0.02;

const INK: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  red: [0.776, 0.157, 0.157],
  blue: [0.082, 0.396, 0.753],
};

const TRUTHY = new Set(["1", "true", "yes", RUSSIAN_YES, "on", "x", "✓", "v"]);

function inkOf(name: string | null | undefined): [number, number, number] {
  const key = name || "black";
  if (key.startsWith("#") && key.length === 7) {
    const n = Number.parseInt(key.slice(1), 16);
    if (Number.isFinite(n)) return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  return INK[key] ?? INK.black;
}

function valueToDraw(field: TemplateField, raw: string, language: string): string | null {
  if (field.type === "checkbox") {

    return checkboxMark(field, TRUTHY.has(raw.trim().toLowerCase())) || null;
  }
  if (field.type === "date") return formatFieldDate(raw.trim(), field.date_format, language);
  return raw;
}

interface Cut {
  readonly embedded: PDFFont;
  readonly ascender: number;
  readonly descender: number;
  has(codePoint: number): boolean;
}

function cutOf(embedded: PDFFont, raw: Uint8Array): Cut {
  const parsed = fontkit.create(raw);

  const font = parsed && "fonts" in parsed ? parsed.fonts[0] : parsed;
  if (!font) throw new Error("unreadable typeface");
  const em = font.unitsPerEm;
  return {
    embedded,
    ascender: font.ascent / em,
    descender: font.descent / em,

    has: (codePoint) => (font.glyphForCodePoint(codePoint)?.id ?? 0) !== 0,
  };
}

interface Segment {
  cut: Cut;
  text: string;
}

interface Face extends FontMetrics {
  segments(text: string): Segment[];
}

function faceOf(primary: Cut, fallback: Cut | null): Face {
  const segments = (text: string): Segment[] => {
    const out: Segment[] = [];
    for (const ch of text) {
      const cut =
        primary.has(ch.codePointAt(0) ?? 0) || !fallback || !fallback.has(ch.codePointAt(0) ?? 0)
          ? primary
          : fallback;
      const last = out[out.length - 1];
      if (last && last.cut === cut) last.text += ch;
      else out.push({ cut, text: ch });
    }
    return out;
  };

  return {

    ascender: primary.ascender,
    descender: primary.descender,

    widthOf: (text, size) =>
      segments(text).reduce((sum, s) => sum + s.cut.embedded.widthOfTextAtSize(s.text, size), 0),
    segments,
  };
}

export interface RenderOptions {

  fonts: Record<string, Uint8Array>;
  fontFamily?: string;
  color?: string;

  hand?: Hand;

  signatures?: Record<string, Uint8Array>;
  language?: string;
}

interface Placed {
  x: number;
  baseline: number;
  text: string;
}

export async function renderPdf(
  pdfBytes: Uint8Array,
  template: TemplateDocument,
  data: Record<string, string>,
  options: RenderOptions,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes);
  doc.registerFontkit(fontkit);

  const embed = async (raw: Uint8Array) =>
    cutOf(await doc.embedFont(raw, { subset: true, features: { calt: false } }), raw);
  const fallbackRaw = options.fonts.fallback;
  const fallback = fallbackRaw ? await embed(fallbackRaw) : null;

  const faces = new Map<string, Face>();
  const faceFor = async (family: string): Promise<Face | null> => {
    const known = faces.get(family);
    if (known) return known;
    const raw = options.fonts[family] ?? options.fonts.handwriting;
    if (!raw) return null;
    const face = faceOf(await embed(raw), fallback);
    faces.set(family, face);
    return face;
  };

  const pages = doc.getPages();
  const language = options.language ?? "ru";

  for (const spec of template.pages) {
    if (spec.page < 1 || spec.page > pages.length) continue;
    const page = pages[spec.page - 1];
    const { width: pw, height: ph } = page.getSize();
    const pageRect: Rect = { x0: 0, y0: 0, x1: pw, y1: ph };

    for (const field of spec.fields) {
      const raw = data[field.id];
      if (raw === undefined) continue;

      if (field.type === "signature") {
        const png = options.signatures?.[String(raw)];
        const box = png ? normaliseRect(pageRect, field) : null;

        if (png && box) await drawSignature(doc, page, ph, box, field, png);
        continue;
      }

      const text = valueToDraw(field, String(raw), language);
      if (text === null || text.trim() === "") continue;

      const family = options.fontFamily || field.style.font_family || "handwriting";
      const face = await faceFor(family);
      if (!face) continue;

      const rect = normaliseRect(pageRect, field);
      if (!rect) continue;

      const ink = inkOf(options.color ?? field.style.color ?? null);
      const placed = place(field, rect, text, face);
      if (placed.length === 0) continue;

      const hand =
        options.hand && supportsHandJitter(family) ? options.hand : (field.style.hand ?? null);
      draw(page, ph, placed, field, face, ink, hand);
    }
  }

  return doc.save();
}

async function drawSignature(
  doc: PDFDocument,
  page: PDFPage,
  pageHeight: number,
  rect: Rect,
  field: TemplateField,
  png: Uint8Array,
): Promise<void> {
  const image = await doc.embedPng(png);
  if (image.width <= 0 || image.height <= 0) return;

  const scale = Math.min(width(rect) / image.width, height(rect) / image.height);
  const drawnWidth = image.width * scale;
  const drawnHeight = image.height * scale;

  const spare = width(rect) - drawnWidth;
  const left =
    field.style.align === "center"
      ? rect.x0 + spare / 2
      : field.style.align === "right"
        ? rect.x0 + spare
        : rect.x0;
  page.drawImage(image, {
    x: left,

    y: pageHeight - rect.y1,
    width: drawnWidth,
    height: drawnHeight,
  });
}

function place(field: TemplateField, rect: Rect, text: string, face: Face): Placed[] {
  const size = fitFontSize(face, rect, field.style.font_size);
  const align = field.style.align;
  const multiline = isMultilineField(field) && field.type !== "checkbox";

  if (!multiline) {

    const flat = text.replace(/\r\n|\n|\r/g, " ");
    const clipped = clipSingleLine(face, flat, width(rect) - 2, size);
    const run = face.widthOf(clipped, size);
    let x = rect.x0 + 1;
    if (align === "center") x = Math.max(x, rect.x0 + (width(rect) - run) / 2);
    else if (align === "right") x = Math.max(x, rect.x1 - run - 1);
    return [{ x, baseline: baselineY(face, rect, size), text: clipped }];
  }

  const pitch = linePitch(field);
  const pad = 1;
  const lines = wrapLines(face, text, size, width(rect) - 2 * pad);
  const out: Placed[] = [];
  for (const [index, line] of lines.entries()) {
    const baseline = cssBaseline(face, rect.y0 + index * pitch, pitch, size);

    if (baseline > rect.y1) break;
    if (!line) continue;
    let x = rect.x0 + pad;
    const run = face.widthOf(line, size);
    if (align === "center") x = Math.max(x, rect.x0 + (width(rect) - run) / 2);
    else if (align === "right") x = Math.max(x, rect.x1 - pad - run);
    out.push({ x, baseline, text: line });
  }
  return out;
}

function draw(
  page: PDFPage,
  pageHeight: number,
  placed: Placed[],
  field: TemplateField,
  face: Face,
  ink: [number, number, number],
  hand: Hand | null,
): void {
  const rect = normaliseRect({ x0: 0, y0: 0, x1: page.getWidth(), y1: pageHeight }, field);
  const size = rect ? fitFontSize(face, rect, field.style.font_size) : field.style.font_size;
  const colour = rgb(ink[0], ink[1], ink[2]);
  const italic = Boolean(field.style.italic);
  const bold = field.style.font_weight === "bold";

  if (handEnabled(hand)) {
    wander(page, pageHeight, placed, field, face, colour, size, italic, hand);
    for (const line of placed) drawRules(page, line, size, face, colour, pageHeight - line.baseline, field);
    return;
  }

  for (const line of placed) {

    const y = pageHeight - line.baseline;
    let pen = line.x;
    for (const segment of face.segments(line.text)) {
      page.drawText(segment.text, {
        x: pen,
        y,
        size,
        font: segment.cut.embedded,
        color: colour,

        ...(italic ? { ySkew: slantAngle() } : {}),

        ...(bold
          ? {
              renderMode: TextRenderingMode.FillAndOutline,
              strokeColor: colour,
              strokeWidth: size * EMBOLDEN,
            }
          : {}),
      });
      pen += segment.cut.embedded.widthOfTextAtSize(segment.text, size);
    }
    drawRules(page, line, size, face, colour, y, field);
  }
}

function wander(
  page: PDFPage,
  pageHeight: number,
  placed: Placed[],
  field: TemplateField,
  face: Face,
  colour: ReturnType<typeof rgb>,
  size: number,
  italic: boolean,
  hand: Hand | null,
): void {
  const pitch = linePitch(field);
  for (const [row, line] of placed.entries()) {
    let pen = line.x;
    for (const [index, char] of [...line.text].entries()) {
      const wobble = glyphJitter(field.id, row, index, hand, pitch, size);
      const x = pen + wobble.dx;
      const baseline = line.baseline + wobble.dy;
      pen += face.widthOf(char, size);
      if (char === " ") continue;

      const total = wobble.shear + (italic ? SLANT : 0);
      const [segment] = face.segments(char);
      page.drawText(char, {
        x,
        y: pageHeight - baseline,
        size,
        font: segment.cut.embedded,
        color: colour,
        ySkew: degrees((Math.atan(total) * 180) / Math.PI),
      });
    }
  }
}

function slantAngle() {
  return degrees((Math.atan(SLANT) * 180) / Math.PI);
}

function drawRules(
  page: PDFPage,
  line: Placed,
  size: number,
  face: Face,
  colour: ReturnType<typeof rgb>,
  y: number,
  field: TemplateField,
): void {
  if (!field.style.underline && !field.style.strikethrough) return;
  const run = face.widthOf(line.text, size);
  if (run <= 0) return;
  const thickness = Math.max(0.4, size * RULE_WEIGHT);
  if (field.style.underline) {
    const at = y - size * UNDERLINE_DROP;
    page.drawLine({ start: { x: line.x, y: at }, end: { x: line.x + run, y: at }, thickness, color: colour });
  }
  if (field.style.strikethrough) {
    const at = y + size * STRIKE_RISE;
    page.drawLine({ start: { x: line.x, y: at }, end: { x: line.x + run, y: at }, thickness, color: colour });
  }
}

export { height };
