import type { TemplateField } from "@/types";

const READABLE_PX = 16;

const MAX_ZOOM = 2;

export function readableScale(field: TemplateField, current: number): number | null {
  const wanted = READABLE_PX / Math.max(field.style.font_size, 1);
  if (wanted <= current) return null;
  return Math.min(wanted, MAX_ZOOM);
}
