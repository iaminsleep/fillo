import type { TemplateField } from "@/types";
import { fontSizeFromHeight } from "@/lib/fieldMetrics";
import { isMultilineField } from "@/lib/fillPreview";
import { snapValue } from "@/stores/editorStore";

export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export function applyResize(
  orig: TemplateField,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  pageWidth: number,
  pageHeight: number,
  snap: boolean,

  lockRatio = false,
) {
  let x = orig.x;
  let y = orig.y;
  let w = orig.width;
  let h = orig.height;
  if (handle.includes("e")) w = orig.width + dx;
  if (handle.includes("s")) h = orig.height + dy;
  if (handle.includes("w")) {
    x = orig.x + dx;
    w = orig.width - dx;
  }
  if (handle.includes("n")) {
    y = orig.y + dy;
    h = orig.height - dy;
  }

  if (lockRatio && orig.width > 0 && orig.height > 0) {
    const ratio = orig.width / orig.height;
    const corner = handle.length === 2;
    const byWidth = corner ? Math.abs(w - orig.width) >= Math.abs(h - orig.height) : handle.includes("e") || handle.includes("w");
    if (byWidth) h = w / ratio;
    else w = h * ratio;

    if (handle.includes("n")) y = orig.y + orig.height - h;
    if (handle.includes("w")) x = orig.x + orig.width - w;
  }

  if (w < 20) {
    if (handle.includes("w")) x = orig.x + orig.width - 20;
    w = 20;
  }
  if (h < 12) {
    if (handle.includes("n")) y = orig.y + orig.height - 12;
    h = 12;
  }
  x = Math.max(0, Math.min(x, pageWidth - w));
  y = Math.max(0, Math.min(y, pageHeight - h));
  w = Math.min(w, pageWidth - x);
  h = Math.min(h, pageHeight - y);
  const height = Math.max(snapValue(h, snap), 8);
  const heightChanged = Math.abs(height - orig.height) > 0.05;

  const scalesWithHeight = !isMultilineField(orig);
  return {
    x: snapValue(x, snap),
    y: snapValue(y, snap),
    width: Math.max(snapValue(w, snap), 8),
    height,
    ...(heightChanged && scalesWithHeight
      ? { style: { ...orig.style, font_size: fontSizeFromHeight(height) } }
      : {}),
  };
}
