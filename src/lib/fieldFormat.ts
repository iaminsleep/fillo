import { MONTHS, normalizeRussianLetters, RUSSIAN_STANDALONE_MONTHS } from "@/i18n/documentLanguage";
import type { TemplateField } from "@/types";

export const DEFAULT_DATE_FORMAT = "DD.MM.YYYY";

export const DATE_FORMATS = [
  "DD.MM.YYYY",
  "DD.MM.YY",
  "DD/MM/YYYY",
  "YYYY-MM-DD",
  "D MMMM YYYY",
] as const;

export const DATE_FORMAT_EXAMPLE = "2026-08-30";

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatFieldDate(
  value: string,
  format?: string | null,
  language = "ru",
): string {
  const m = ISO.exec(value.trim());
  if (!m) return value;
  const [, y, mo, d] = m;
  const month = Number(mo);
  switch (format ?? DEFAULT_DATE_FORMAT) {
    case "DD.MM.YY":
      return `${d}.${mo}.${y.slice(2)}`;
    case "DD/MM/YYYY":
      return `${d}/${mo}/${y}`;
    case "YYYY-MM-DD":
      return `${y}-${mo}-${d}`;
    case "D MMMM YYYY":
      return `${Number(d)} ${(MONTHS[language] ?? MONTHS.ru)[month - 1] ?? mo} ${y}`;
    default:
      return `${d}.${mo}.${y}`;
  }
}

export function parseFieldDate(text: string): string | null {
  const t = text.trim();
  const iso = ISO.exec(t);
  if (iso) return valid(iso[1], iso[2], iso[3]) ? t : null;

  const named = /^(\d{1,2})\s+(\p{L}+)\s+(\d{4})$/u.exec(t);
  if (named) {
    const month = monthNumber(named[2]);
    if (month === null) return null;
    return build(named[3], String(month), named[1]);
  }

  const parts = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2}|\d{4})$/.exec(t);
  if (!parts) return null;
  const [, d, m, rawYear] = parts;
  return build(rawYear.length === 2 ? `20${rawYear}` : rawYear, m, d);
}

function build(y: string, m: string, d: string): string | null {
  const year = y.padStart(4, "0");
  const month = m.padStart(2, "0");
  const day = d.padStart(2, "0");
  return valid(year, month, day) ? `${year}-${month}-${day}` : null;
}

function monthNumber(name: string): number | null {
  const lower = normalizeRussianLetters(name.toLowerCase());
  const at = (list: readonly string[]) =>
    list.findIndex((m) => normalizeRussianLetters(m) === lower);
  const genitive = at(MONTHS.ru);
  if (genitive >= 0) return genitive + 1;
  const nominative = at(RUSSIAN_STANDALONE_MONTHS);
  return nominative >= 0 ? nominative + 1 : null;
}

function valid(y: string, m: string, d: string): boolean {
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function selectOptions(field: Pick<TemplateField, "options">): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of field.options ?? []) {
    const option = raw.trim();
    if (!option || seen.has(option)) continue;
    seen.add(option);
    out.push(option);
  }
  return out;
}

export function checkboxMarks(field: Pick<TemplateField, "options">): {
  on: string;
  off: string;
} {
  return { on: field.options?.[0] ?? "✓", off: field.options?.[1] ?? "" };
}

export function checkboxMark(field: Pick<TemplateField, "options">, checked: boolean): string {
  const marks = checkboxMarks(field);
  return checked ? marks.on : marks.off;
}
