export { AppI18nProvider, useLocaleChoice } from "./AppI18nProvider";
export { I18nProvider, useI18n, useLocale, useT } from "./I18nProvider";
export type { TKey, TranslationOverrides } from "./keys";
export {
  CONFIGURED_LOCALE,
  FALLBACK_LOCALE,
  browserLocale,
  LOCALE_NAMES,
  normalizeLocale,
  resolveLocale,
  SUPPORTED_LOCALES,
  type Locale,
} from "./locale";
export { isPlural, plural, pluralCategories, selectPlural, type Plural } from "./plural";
export {
  createTranslate,
  DICTIONARIES,
  mergeTranslations,
  type Translate,
  type TranslateParams,
} from "./translate";
export type { Dictionary } from "./dictionary/ru";
