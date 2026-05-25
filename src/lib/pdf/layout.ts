import { fallbackLinePitch } from "@/lib/fieldMetrics";
import type { TemplateField } from "@/types";

export interface FontMetrics {

  readonly ascender: number;

  readonly descender: number;

  widthOf(text: string, size: number): number;
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const width = (r: Rect): number => r.x1 - r.x0;
export const height = (r: Rect): number => r.y1 - r.y0;

export function normaliseRect(page: Rect, field: TemplateField): Rect | null {
  const x0 = field.x;
  const y0 = field.y;
  const x1 = x0 + field.width;
  const y1 = y0 + field.height;
  const rect: Rect = {
    x0: Math.max(Math.min(x0, x1), page.x0),
    y0: Math.max(Math.min(y0, y1), page.y0),
    x1: Math.min(Math.max(x0, x1), page.x1),
    y1: Math.min(Math.max(y0, y1), page.y1),
  };
  if (width(rect) < 2 || height(rect) < 2) return null;
  return rect;
}

export function fitFontSize(font: FontMetrics, rect: Rect, requested: number): number {
  const span = Math.max(font.ascender - font.descender, 1);
  const maxByHeight = Math.max(4, (height(rect) * 0.92) / span);
  return Math.min(Math.max(requested || 12, 4), maxByHeight);
}

export function cssBaseline(
  font: FontMetrics,
  lineTop: number,
  lineHeight: number,
  size: number,
): number {
  const span = Math.max(font.ascender - font.descender, 0.1);
  const halfLeading = (lineHeight - span * size) / 2;
  return lineTop + halfLeading + font.ascender * size;
}

export function baselineY(font: FontMetrics, rect: Rect, size: number): number {
  const lineTop = rect.y0 + (height(rect) - size) / 2;
  const baseline = cssBaseline(font, lineTop, size, size);

  const lowest = rect.y1 + font.descender * size;
  return Math.max(rect.y0 + size * 0.5, Math.min(baseline, lowest));
}

export function linePitch(field: TemplateField): number {
  const pitch = field.style.line_height;
  if (typeof pitch === "number" && pitch > 0) return pitch;
  return fallbackLinePitch(field.style.font_size > 0 ? field.style.font_size : 12);
}

export function wrapLines(
  font: FontMetrics,
  text: string,
  size: number,
  maxWidth: number,
): string[] {
  if (maxWidth <= 0) return [];
  const fits = (candidate: string) => font.widthOf(candidate, size) <= maxWidth;

  const splitLong = (word: string): string[] => {
    const parts: string[] = [];
    let current = "";
    for (const ch of word) {
      if (current && !fits(current + ch)) {
        parts.push(current);
        current = ch;
      } else {
        current += ch;
      }
    }
    if (current) parts.push(current);
    return parts;
  };

  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let current = "";
    for (const word of paragraph.split(" ")) {
      if (!word) {

        if (current && fits(current + " ")) current += " ";
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (fits(candidate)) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = "";
      }
      if (fits(word)) {
        current = word;
      } else {
        const pieces = splitLong(word);
        lines.push(...pieces.slice(0, -1));
        current = pieces.length > 0 ? pieces[pieces.length - 1] : "";
      }
    }
    lines.push(current);
  }
  return lines;
}

export function clipSingleLine(
  font: FontMetrics,
  text: string,
  maxWidth: number,
  size: number,
): string {
  if (maxWidth <= 0 || !text) return "";
  if (font.widthOf(text, size) <= maxWidth) return text;

  let low = 0;
  let high = text.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (font.widthOf(text.slice(0, middle), size) <= maxWidth) low = middle;
    else high = middle - 1;
  }
  return text.slice(0, low);
}
