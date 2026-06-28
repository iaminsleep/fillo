import { normalizeRussianLetters } from "@/i18n/documentLanguage";
import { selectOptions } from "@/lib/fieldFormat";
import type { TemplateField } from "@/types";

export interface FieldMatch {
  targetId: string;
  sourceId: string;

  label: string;
  value: string;
}

const MIN_LABEL_CHARS = 2;

const MAX_INITIALS = 4;

export function normaliseLabel(label: string | null | undefined): string {
  if (!label) return "";
  return normalizeRussianLetters(label.normalize("NFKC").toLowerCase())
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function labelsMatch(a: string, b: string): boolean {
  if (a.length < MIN_LABEL_CHARS || b.length < MIN_LABEL_CHARS) return false;
  if (a === b) return true;
  return isInitialsOf(a, b) || isInitialsOf(b, a);
}

function isInitialsOf(short: string, long: string): boolean {
  if (short.includes(" ") || short.length > MAX_INITIALS) return false;
  const words = long.split(" ");
  if (words.length !== short.length) return false;
  return words.every((word, i) => word.startsWith(short[i]!));
}

export function canCarryValue(from: TemplateField, to: TemplateField, value: string): boolean {
  if (!value.trim()) return false;
  for (const field of [from, to]) {
    if (field.type === "signature" || field.type === "checkbox") return false;
  }

  if (from.type === "date" || to.type === "date") return from.type === to.type;
  if (to.type === "select" && !selectOptions(to).includes(value)) return false;
  if (from.type === "select" && to.type !== "select" && to.type !== "text") return false;

  if (value.includes("\n") && to.type !== "multiline" && !to.multiline) return false;
  return true;
}

export function matchFields(
  target: readonly TemplateField[],
  source: readonly TemplateField[],
  sourceValues: Record<string, string>,
  targetValues: Record<string, string>,
): FieldMatch[] {
  const targetKeys = uniqueByLabel(target);
  const sourceKeys = uniqueByLabel(source);

  const out: FieldMatch[] = [];
  const taken = new Set<string>();

  for (const [key, field] of targetKeys) {
    if ((targetValues[field.id] ?? "").trim()) continue;
    const from = findSource(key, sourceKeys, taken);
    if (!from) continue;
    const value = sourceValues[from.field.id] ?? "";
    if (!canCarryValue(from.field, field, value)) continue;
    taken.add(from.key);
    out.push({ targetId: field.id, sourceId: from.field.id, label: field.label ?? field.id, value });
  }
  return out;
}

export function uniqueByLabel(fields: readonly TemplateField[]): Map<string, TemplateField> {
  const seen = new Map<string, TemplateField>();
  const doubled = new Set<string>();
  for (const field of fields) {
    const key = normaliseLabel(field.label);
    if (key.length < MIN_LABEL_CHARS) continue;
    if (seen.has(key)) doubled.add(key);
    seen.set(key, field);
  }
  for (const key of doubled) seen.delete(key);
  return seen;
}

function findSource(
  key: string,
  sources: Map<string, TemplateField>,
  taken: Set<string>,
): { key: string; field: TemplateField } | null {
  const exact = sources.get(key);
  if (exact && !taken.has(key)) return { key, field: exact };
  for (const [other, field] of sources) {
    if (!taken.has(other) && labelsMatch(key, other)) return { key: other, field };
  }
  return null;
}
