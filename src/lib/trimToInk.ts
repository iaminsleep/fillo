
const PADDING = 8;

export interface InkBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function inkBounds(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  padding = PADDING,
): InkBounds | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (alpha[(y * width + x) * 4 + 3] === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;

  const x0 = Math.max(0, minX - padding);
  const y0 = Math.max(0, minY - padding);
  const x1 = Math.min(width, maxX + 1 + padding);
  const y1 = Math.min(height, maxY + 1 + padding);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function trimToInk(
  source: HTMLCanvasElement,
  padding = PADDING,
): HTMLCanvasElement | null {
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx || source.width === 0 || source.height === 0) return null;

  const { data } = ctx.getImageData(0, 0, source.width, source.height);
  const box = inkBounds(data, source.width, source.height, padding);
  if (!box) return null;

  const out = document.createElement("canvas");
  out.width = box.width;
  out.height = box.height;
  const target = out.getContext("2d");
  if (!target) return null;
  target.drawImage(source, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
  return out;
}
