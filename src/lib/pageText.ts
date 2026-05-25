

export interface TextBox {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FieldBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const CHAR_WIDTH_RATIO = 0.5;

const MIN_VISIBLE_CHARS = 5;

const FIELD_PADDING_PX = 8;

export function placeholderFits(widthPx: number, fontSizePx: number): boolean {
  if (!(fontSizePx > 0)) return false;
  return widthPx >= MIN_VISIBLE_CHARS * CHAR_WIDTH_RATIO * fontSizePx + FIELD_PADDING_PX;
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

export function repeatsPrintedLabel(label: string, nearby: readonly string[]): boolean {
  const needle = normalise(label);
  if (needle.length < 3) return false;
  return nearby.some((text) => {
    const hay = normalise(text);
    if (hay.length < 3) return false;
    return hay.includes(needle) || needle.includes(hay);
  });
}

const LABEL_REACH = 24;

export function textBeside(field: FieldBox, boxes: readonly TextBox[]): string[] {
  const midY = field.y + field.height / 2;
  return boxes
    .filter((b) => {
      const sameLine = midY >= b.y - 2 && midY <= b.y + b.height + 2;
      if (!sameLine) return false;
      const rightOf = b.x + b.width;

      return rightOf <= field.x + field.width && rightOf >= field.x - LABEL_REACH;
    })
    .map((b) => b.text);
}
