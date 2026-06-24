import { toTenth } from "@/lib/round";
import type { FieldCandidate, TemplatePage } from "@/types";

const HEIGHT_TO_FONT = 0.72;

export function fontSizeFromHeight(height: number): number {
  return Math.max(4, Math.min(96, toTenth(height * HEIGHT_TO_FONT)));
}

export function maxFontSizeForFieldHeight(height: number): number {
  return fontSizeFromHeight(height);
}

export function fallbackLinePitch(fontSize: number): number {
  const size = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12;
  return size / HEIGHT_TO_FONT;
}

export function linePitchFromCandidate(pitch: number | null | undefined): number | null {
  return typeof pitch === "number" && pitch > 0 ? toTenth(pitch) : null;
}

export function heightFromFontSize(fontSize: number): number {
  const size = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12;
  return Math.max(12, toTenth(size / HEIGHT_TO_FONT));
}

export function slugFieldId(label: string): string {
  const trimmed = label.trim().toLowerCase().replace(/\s+/g, "_");
  const cleaned = trimmed.replace(/[^\p{L}\p{N}_-]/gu, "");
  return cleaned || `field_${Date.now().toString(36)}`;
}

type Box = { x: number; y: number; width: number; height: number };

export function overlapRatio(a: Box, b: Box): number {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  const w = right - left;
  const h = bottom - top;
  if (w <= 0 || h <= 0) return 0;
  const minArea = Math.min(a.width * a.height, b.width * b.height);
  if (minArea <= 0) return 0;
  return (w * h) / minArea;
}

const OVERLAP_THRESHOLD = 0.12;

export function excludeOverlappingCandidates(
  candidates: FieldCandidate[],
  pages: TemplatePage[],
): { kept: FieldCandidate[]; skipped: number } {
  const kept = candidates.filter((candidate) => {
    const page = pages.find((p) => p.page === candidate.page);
    if (!page) return true;
    return !page.fields.some((field) => overlapRatio(candidate, field) > OVERLAP_THRESHOLD);
  });
  return { kept, skipped: candidates.length - kept.length };
}
