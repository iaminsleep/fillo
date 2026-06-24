
export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Guides {

  vertical: boolean;

  horizontal: boolean;

  dx: number;
  dy: number;
}

export const NO_GUIDES: Guides = { vertical: false, horizontal: false, dx: 0, dy: 0 };

export function centreGuides(
  bounds: Bounds,
  pageWidth: number,
  pageHeight: number,
  tolerance: number,
): Guides {
  if (tolerance <= 0) return NO_GUIDES;

  const offBy = (position: number, size: number, page: number) => page / 2 - (position + size / 2);
  const dx = offBy(bounds.x, bounds.width, pageWidth);
  const dy = offBy(bounds.y, bounds.height, pageHeight);

  const vertical = Math.abs(dx) <= tolerance;
  const horizontal = Math.abs(dy) <= tolerance;
  return {
    vertical,
    horizontal,
    dx: vertical ? dx : 0,
    dy: horizontal ? dy : 0,
  };
}

export function boundsOf(fields: Bounds[]): Bounds | null {
  if (fields.length === 0) return null;
  const x = Math.min(...fields.map((f) => f.x));
  const y = Math.min(...fields.map((f) => f.y));
  return {
    x,
    y,
    width: Math.max(...fields.map((f) => f.x + f.width)) - x,
    height: Math.max(...fields.map((f) => f.y + f.height)) - y,
  };
}
