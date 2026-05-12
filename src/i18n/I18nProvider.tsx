import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { TranslationOverrides } from "./keys";
import { FALLBACK_LOCALE, type Locale } from "./locale";
import { createTranslate, DICTIONARIES, mergeTranslations, type Translate } from "./translate";

interface I18n {
  locale: Locale;
  t: Translate;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({
  locale,
  overrides,
  children,
}: {
  locale: Locale;
  overrides?: TranslationOverrides;
  children: ReactNode;
}) {
  const value = useMemo<I18n>(
    () => ({
      locale,
      t: createTranslate(locale, mergeTranslations(DICTIONARIES[locale], overrides)),
    }),
    [locale, overrides],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

const fallback: I18n = {
  locale: FALLBACK_LOCALE,
  t: createTranslate(FALLBACK_LOCALE, DICTIONARIES[FALLBACK_LOCALE]),
};

export function useI18n(): I18n {
  return useContext(I18nContext) ?? fallback;
}

export function useT(): Translate {
  return useI18n().t;
}

export function useLocale(): Locale {
  return useI18n().locale;
}
