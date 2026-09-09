import type { FieldSnapshot } from "../core/SpeechSession";
import { applyTranscriptToField, normalizeTranscript } from "./applyTranscriptToField";

export interface CaretAnchor {
  fieldId: string;

  base: string;
  start: number;
  end: number;
}

export interface ComposedValue {
  value: string;

  caret: number;
}

const CLINGS_LEFT = /^[\s,.;:!?)»\]]/;

function findInput(
  root: Document | ShadowRoot,
  fieldId: string,
): HTMLInputElement | HTMLTextAreaElement | null {
  if (typeof document === "undefined") return null;
  const escape = typeof CSS !== "undefined" && CSS.escape ? CSS.escape : (s: string) => s;
  const wrapper = root.querySelector(`[data-fill-field-id="${escape(fieldId)}"]`);
  const el = wrapper?.querySelector("input, textarea");
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el;
  return null;
}

export function captureCaretAnchor(
  root: Document | ShadowRoot,
  fieldId: string,
  value: string,
): CaretAnchor {
  const el = findInput(root, fieldId);
  if (!el || el.selectionStart == null || el.selectionEnd == null) {

    return { fieldId, base: value, start: value.length, end: value.length };
  }

  const max = value.length;
  const start = Math.min(Math.max(0, el.selectionStart), max);
  const end = Math.min(Math.max(start, el.selectionEnd), max);
  return { fieldId, base: value, start, end };
}

export function spliceText(
  base: string,
  start: number,
  end: number,
  insert: string,
): ComposedValue {
  const left = base.slice(0, Math.min(start, base.length));
  const right = base.slice(Math.min(end, base.length));
  const middle = insert.trim();

  if (!middle) {

    const joined = left + right;
    const healed = left.length === 0 ? joined.replace(/^\s+/, "") : joined.replace(/\s{2,}/, " ");
    return { value: healed, caret: Math.min(left.length, healed.length) };
  }

  const needsLeadingSpace = left.length > 0 && !/\s$/.test(left);
  const needsTrailingSpace = right.length > 0 && !CLINGS_LEFT.test(right);

  const body = (needsLeadingSpace ? " " : "") + middle + (needsTrailingSpace ? " " : "");
  return { value: left + body + right, caret: left.length + body.length - (needsTrailingSpace ? 1 : 0) };
}

export function composeFieldValue(
  field: FieldSnapshot,
  anchor: CaretAnchor,
  transcript: string,
): ComposedValue {
  if (field.type === "checkbox" || field.type === "select") {
    const coerced = applyTranscriptToField(field, transcript);
    return { value: coerced, caret: coerced.length };
  }

  const text = normalizeTranscript(transcript);
  if (!text) return { value: anchor.base, caret: anchor.start };
  return spliceText(anchor.base, anchor.start, anchor.end, text);
}
