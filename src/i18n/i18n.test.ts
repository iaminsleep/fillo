import { applyTranscriptToField } from "@/features/speech/utils/applyTranscriptToField";
import { normaliseLabel } from "@/lib/labelMatch";
import { guessType } from "@/lib/pdf/detectFields";
import { describe, expect, it, vi } from "vitest";
import { en } from "./dictionary/en";
import { ru } from "./dictionary/ru";
import { normalizeLocale, resolveLocale, SUPPORTED_LOCALES, type Locale } from "./locale";
import { isPlural, pluralCategories, type Plural } from "./plural";
import { createTranslate, DICTIONARIES, mergeTranslations } from "./translate";

const t = (locale: Locale) => createTranslate(locale, DICTIONARIES[locale]);

describe("translating", () => {
  it("falls back to the language everything was written in", () => {

    const patchy = structuredClone(DICTIONARIES.en);
    delete (patchy.common as Partial<typeof patchy.common>).save;
    expect(createTranslate("en", patchy)("common.save")).toBe("Сохранить");
  });

  it("Returns the key for missing translations", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(t("ru")("common.nope" as never)).toBe("common.nope");
    warn.mockRestore();
  });
});

describe("counted phrases", () => {
  it("uses the four forms Russian has", () => {
    const ruT = t("ru");
    expect(ruT("templatesList.fieldsCount", { count: 1 })).toBe("1 поле");
    expect(ruT("templatesList.fieldsCount", { count: 3 })).toBe("3 поля");
    expect(ruT("templatesList.fieldsCount", { count: 5 })).toBe("5 полей");
    expect(ruT("templatesList.fieldsCount", { count: 21 })).toBe("21 поле");

    expect(ruT("templatesList.fieldsCount", { count: 11 })).toBe("11 полей");
  });

  it("uses the two English has", () => {
    expect(t("en")("templatesList.fieldsCount", { count: 1 })).toBe("1 field");
    expect(t("en")("templatesList.fieldsCount", { count: 5 })).toBe("5 fields");
  });

  it("covers every form each language's own rules can produce", () => {

    const missing: string[] = [];
    for (const locale of SUPPORTED_LOCALES) {
      const wanted = pluralCategories(locale);
      walk(DICTIONARIES[locale], (path, value) => {
        if (!isPlural(value)) return;
        for (const category of wanted) {
          if (value[category] === undefined) missing.push(`${locale}: ${path}.${category}`);
        }
      });
    }
    expect(missing).toEqual([]);
  });
});

describe("English translations", () => {
  it("has no Russian left in it", () => {
    const left: string[] = [];
    walk(en, (path, value) => {
      const texts = isPlural(value)
        ? Object.values(value).filter((v): v is string => typeof v === "string")
        : typeof value === "string"
          ? [value]
          : [];
      for (const text of texts) if (/[А-Яа-яЁё]/.test(text)) left.push(`${path}: ${text}`);
    });
    expect(left).toEqual([]);
  });

});

describe("choosing a language", () => {
  it("takes the first answer it is given", () => {
    expect(resolveLocale("en", "ru")).toBe("en");
    expect(resolveLocale(null, "ru")).toBe("ru");
  });

  it("reads a region tag as its language", () => {
    expect(normalizeLocale("ru-RU")).toBe("ru");
    expect(normalizeLocale("en_US")).toBe("en");
    expect(normalizeLocale("RU")).toBe("ru");
  });

  it("Rejects unsupported locales", () => {
    expect(normalizeLocale("fr-CA")).toBeNull();
    expect(normalizeLocale("")).toBeNull();
    expect(normalizeLocale(undefined)).toBeNull();
  });
});

describe("Host translation overrides", () => {
  it("replaces one phrase and leaves its neighbours alone", () => {
    const merged = mergeTranslations(DICTIONARIES.ru, {
      common: { save: "Сохранить изменения" },
    });
    expect(createTranslate("ru", merged)("common.save")).toBe("Сохранить изменения");

    expect(createTranslate("ru", merged)("common.cancel")).toBe("Отмена");
    expect(ru.common.save).toBe("Сохранить");
  });

  it("replaces a counted phrase whole", () => {
    const merged = mergeTranslations(DICTIONARIES.ru, {
      templatesList: {
        fieldsCount: { one: "{count} графа", few: "{count} графы", other: "{count} граф" },
      },
    });
    const translate = createTranslate("ru", merged);
    expect(translate("templatesList.fieldsCount", { count: 1 })).toBe("1 графа");
    expect(translate("templatesList.fieldsCount", { count: 5 })).toBe("5 граф");
  });
});

function walk(node: unknown, visit: (path: string, value: string | Plural) => void, at = ""): void {
  if (typeof node === "string" || isPlural(node)) {
    visit(at, node as string | Plural);
    return;
  }
  if (typeof node !== "object" || node === null) return;
  for (const [key, value] of Object.entries(node)) {
    walk(value, visit, at ? `${at}.${key}` : key);
  }
}

it("recognizes Russian input in document fields", () => {
  expect(guessType("д. р.", "blank")).toBe("date");
  expect(applyTranscriptToField({ type: "checkbox", multiline: false }, "да")).toBe("true");
  expect(normaliseLabel("Приём")).toBe(normaliseLabel("прием"));
});
