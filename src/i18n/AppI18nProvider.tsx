import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { I18nProvider } from "./I18nProvider";
import { CONFIGURED_LOCALE, normalizeLocale, resolveLocale, type Locale } from "./locale";
import { DICTIONARIES } from "./translate";

const STORAGE_KEY = "fillo.locale";

function readStored(): Locale | null {
  try {
    return normalizeLocale(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function store(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {

  }
}

interface LocaleChoice {
  locale: Locale;
  choose: (locale: Locale) => void;
}

const LocaleChoiceContext = createContext<LocaleChoice | null>(null);

export function useLocaleChoice(): LocaleChoice | null {
  return useContext(LocaleChoiceContext);
}

export function AppI18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => resolveLocale(readStored(), CONFIGURED_LOCALE));

  const choose = useCallback((next: Locale) => {
    store(next);
    setLocale(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = DICTIONARIES[locale].app.title;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", DICTIONARIES[locale].app.description);
  }, [locale]);

  return (
    <LocaleChoiceContext.Provider value={{ locale, choose }}>
      <I18nProvider locale={locale}>{children}</I18nProvider>
    </LocaleChoiceContext.Provider>
  );
}
