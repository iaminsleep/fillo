import { createTranslate, DICTIONARIES } from "../src/i18n/translate";
import type { TKey } from "../src/i18n/keys";
import type { Locale } from "../src/i18n/locale";

export const LOCALE: Locale = process.env.E2E_LOCALE === "en" ? "en" : "ru";

export const t = createTranslate(LOCALE, DICTIONARIES[LOCALE]);

export function prefix(key: TKey): string {
  return t(key).split("{")[0];
}

export function rx(key: TKey, params?: Record<string, string | number>): RegExp {
  return new RegExp(escape(t(key, params)));
}

export function pattern(key: TKey, params: Record<string, string | number> = {}): RegExp {
  const marker = "\u0000";
  const filled = t(key, { ...blanks(key, marker), ...params });
  return new RegExp(escape(filled).split(marker).join(".*"));
}

function blanks(key: TKey, marker: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, name] of t(key).matchAll(/\{(\w+)\}/g)) out[name] = marker;
  return out;
}

export function anyOf(...keys: TKey[]): RegExp {
  return new RegExp(keys.map((key) => escape(t(key))).join("|"));
}

export function startsWith(key: TKey, params?: Record<string, string | number>): RegExp {
  return new RegExp(`^${escape(t(key, params))}`);
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
