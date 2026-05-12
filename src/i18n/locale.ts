

export const SUPPORTED_LOCALES = ["ru", "en"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_NAMES: Record<Locale, string> = {
  ru: "Русский",
  en: "English",
};

function isSupported(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function normalizeLocale(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const base = tag.trim().toLowerCase().split(/[-_]/)[0];
  return isSupported(base) ? base : null;
}

export const CONFIGURED_LOCALE: Locale | null =
  normalizeLocale(import.meta.env.VITE_LOCALE);

export const FALLBACK_LOCALE: Locale = "ru";

export function browserLocale(): Locale | null {
  if (typeof navigator === "undefined") return null;
  for (const tag of navigator.languages ?? [navigator.language]) {
    const locale = normalizeLocale(tag);
    if (locale) return locale;
  }
  return null;
}

export function resolveLocale(...candidates: (string | null | undefined)[]): Locale {
  for (const candidate of candidates) {
    const locale = normalizeLocale(candidate);
    if (locale) return locale;
  }
  return browserLocale() ?? FALLBACK_LOCALE;
}
