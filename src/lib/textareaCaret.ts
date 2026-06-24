

const MIRRORED_STYLE = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-variant",
  "font-stretch",
  "letter-spacing",
  "word-spacing",
  "text-transform",
  "text-indent",
  "line-height",
  "tab-size",
  "word-break",
  "overflow-wrap",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
] as const;

interface Spot {

  top: number;

  left: number;
}

function withMirror<T>(el: HTMLTextAreaElement, read: (text: Text, length: number) => T | null): T | null {
  const doc = el.ownerDocument;
  const view = doc.defaultView;

  if (!view || el.clientWidth <= 0) return null;

  const computed = view.getComputedStyle(el);
  const mirror = doc.createElement("div");
  for (const prop of MIRRORED_STYLE) {
    mirror.style.setProperty(prop, computed.getPropertyValue(prop));
  }
  mirror.style.position = "absolute";
  mirror.style.top = "0";
  mirror.style.left = "-9999px";
  mirror.style.visibility = "hidden";
  mirror.style.pointerEvents = "none";

  mirror.style.boxSizing = "border-box";
  mirror.style.width = `${el.clientWidth}px`;
  mirror.style.height = "auto";

  mirror.style.whiteSpace = "pre-wrap";

  const text = doc.createTextNode(el.value);
  mirror.appendChild(text);
  doc.body.appendChild(mirror);
  try {
    return read(text, el.value.length);
  } catch {

    return null;
  } finally {
    mirror.remove();
  }
}

function spotAt(text: Text, length: number, index: number): Spot | null {
  const doc = text.ownerDocument;
  if (!doc) return null;
  const range = doc.createRange();

  if (length === 0) {
    range.selectNodeContents(text);
    const empty = range.getBoundingClientRect();
    return { top: empty.top, left: empty.left };
  }

  const clamped = Math.min(Math.max(index, 0), length - 1);
  range.setStart(text, clamped);
  range.setEnd(text, clamped + 1);
  const rect = range.getBoundingClientRect();

  return { top: rect.top, left: index > clamped ? rect.right : rect.left };
}

function lineStep(el: HTMLTextAreaElement): number {
  const computed = el.ownerDocument.defaultView?.getComputedStyle(el);
  const declared = computed ? Number.parseFloat(computed.lineHeight) : Number.NaN;
  if (Number.isFinite(declared) && declared > 0) return declared;
  const size = computed ? Number.parseFloat(computed.fontSize) : Number.NaN;
  return Number.isFinite(size) && size > 0 ? size * 1.2 : 16;
}

function firstIndexAtOrBelow(text: Text, length: number, top: number): number {
  let low = 0;
  let high = length;
  while (low < high) {
    const mid = (low + high) >> 1;
    const spot = spotAt(text, length, mid);
    if (spot && spot.top >= top) high = mid;
    else low = mid + 1;
  }
  return low;
}

interface AdjacentLine {

  from: number;
  to: number;
}

function adjacentLine(
  text: Text,
  length: number,
  caret: number,
  backward: boolean,
  step: number,
): { line: AdjacentLine; caretLeft: number } | null {
  const here = spotAt(text, length, caret);
  if (!here) return null;

  const half = step / 2;

  if (backward) {
    const lineStart = firstIndexAtOrBelow(text, length, here.top - half);
    if (lineStart <= 0) return null;
    const above = spotAt(text, length, lineStart - 1);
    if (!above || above.top >= here.top - half) return null;
    return {
      line: { from: firstIndexAtOrBelow(text, length, above.top - half), to: lineStart - 1 },
      caretLeft: here.left,
    };
  }

  const lineStart = firstIndexAtOrBelow(text, length, here.top + half);
  if (lineStart > length) return null;
  const below = spotAt(text, length, lineStart);
  if (!below || below.top <= here.top + half) return null;

  const next = firstIndexAtOrBelow(text, length, below.top + half);
  return { line: { from: lineStart, to: Math.max(lineStart, next - 1) }, caretLeft: here.left };
}

export function hasAdjacentLine(el: HTMLTextAreaElement, backward: boolean): boolean {
  const caret = el.selectionStart ?? 0;
  return (
    withMirror(el, (text, length) => (adjacentLine(text, length, caret, backward, lineStep(el)) ? true : null)) ===
    true
  );
}

export function moveCaretToAdjacentLine(el: HTMLTextAreaElement, backward: boolean): boolean {
  const caret = el.selectionStart ?? 0;
  const target = withMirror(el, (text, length) => {
    const found = adjacentLine(text, length, caret, backward, lineStep(el));
    if (!found) return null;

    const { from, to } = found.line;
    let best = from;
    let bestGap = Number.POSITIVE_INFINITY;
    for (let index = from; index <= to; index += 1) {
      const spot = spotAt(text, length, index);
      if (!spot) continue;
      const gap = Math.abs(spot.left - found.caretLeft);
      if (gap < bestGap) {
        bestGap = gap;
        best = index;
      }
    }

    if (to === length - 1) {
      const end = spotAt(text, length, length);
      if (end && Math.abs(end.left - found.caretLeft) < bestGap) best = length;
    }
    return best;
  });

  if (target == null) return false;
  el.setSelectionRange(target, target);
  return true;
}
