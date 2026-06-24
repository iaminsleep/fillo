import { snapValue } from "@/stores/editorStore";
import type { TemplateField } from "@/types";

export function moveFields(
  fields: TemplateField[],
  anchorId: string,
  dx: number,
  dy: number,
  pageWidth: number,
  pageHeight: number,
  snap: boolean,
): Record<string, { x: number; y: number }> {
  if (fields.length === 0) return {};

  const left = Math.min(...fields.map((f) => f.x));
  const top = Math.min(...fields.map((f) => f.y));
  const right = Math.max(...fields.map((f) => f.x + f.width));
  const bottom = Math.max(...fields.map((f) => f.y + f.height));

  const clampedDx = Math.max(-left, Math.min(pageWidth - right, dx));
  const clampedDy = Math.max(-top, Math.min(pageHeight - bottom, dy));

  const anchor = fields.find((f) => f.id === anchorId) ?? fields[0];
  const offsetX = snapValue(anchor.x + clampedDx, snap) - anchor.x;
  const offsetY = snapValue(anchor.y + clampedDy, snap) - anchor.y;

  const out: Record<string, { x: number; y: number }> = {};
  for (const field of fields) {
    out[field.id] = {

      x: Math.max(0, Math.min(pageWidth - field.width, field.x + offsetX)),
      y: Math.max(0, Math.min(pageHeight - field.height, field.y + offsetY)),
    };
  }
  return out;
}
