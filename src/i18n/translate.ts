import { en } from "./dictionary/en";
import { ru, type Dictionary } from "./dictionary/ru";
import type { TKey, TranslationOverrides } from "./keys";
import type { Locale } from "./locale";
import { isPlural, selectPlural, type Plural } from "./plural";

export const DICTIONARIES: Record<Locale, Dictionary> = { ru, en };

export type TranslateParams = Record<string, string | number>;

export type Translate = (key: TKey, params?: TranslateParams) => string;

type Node = string | Plural | { [key: string]: Node };

function walk(root: Node, path: string[]): Node | undefined {
  let node: Node | undefined = root;
  for (const step of path) {
    if (typeof node !== "object" || node === null || isPlural(node)) return undefined;
    node = (node as { [key: string]: Node })[step];
    if (node === undefined) return undefined;
  }
  return node;
}

function interpolate(text: string, params: TranslateParams | undefined): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

export function createTranslate(locale: Locale, dictionary: Dictionary): Translate {
  return (key, params) => {
    const path = key.split(".");
    const found = walk(dictionary as unknown as Node, path) ?? walk(ru as unknown as Node, path);

    if (found === undefined) {
      if (import.meta.env.DEV) console.warn(`[i18n] Missing translation "${key}"`);
      return key;
    }

    if (isPlural(found)) {
      const count = Number(params?.count ?? 0);
      return interpolate(selectPlural(found, count, locale), params);
    }

    if (typeof found !== "string") {
      if (import.meta.env.DEV) console.warn(`[i18n] Expected a string at "${key}"`);
      return key;
    }

    return interpolate(found, params);
  };
}

export function mergeTranslations(base: Dictionary, overrides?: TranslationOverrides): Dictionary {
  if (!overrides) return base;
  return mergeNode(base as unknown as Node, overrides as Record<string, unknown>) as Dictionary;
}

function mergeNode(base: Node, overrides: Record<string, unknown>): Node {
  if (typeof base !== "object" || base === null) return base;

  if (isPlural(base)) {
    return { ...(overrides as object), _plural: true } as Plural;
  }

  const out: { [key: string]: Node } = { ...(base as { [key: string]: Node }) };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    const current = out[key];
    if (typeof value === "string") {
      out[key] = value;
    } else if (typeof value === "object" && value !== null && current !== undefined) {
      out[key] = mergeNode(current, value as Record<string, unknown>);
    }
  }
  return out;
}
