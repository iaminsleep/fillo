

export interface Plural {
  readonly _plural: true;
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

export type PluralForms = Omit<Plural, "_plural">;

export function plural(forms: PluralForms): Plural {
  return { _plural: true, ...forms };
}

export function isPlural(value: unknown): value is Plural {
  return typeof value === "object" && value !== null && (value as Plural)._plural === true;
}

const rules = new Map<string, Intl.PluralRules>();

function rulesFor(locale: string): Intl.PluralRules {
  let cached = rules.get(locale);
  if (!cached) {
    cached = new Intl.PluralRules(locale);
    rules.set(locale, cached);
  }
  return cached;
}

export function selectPlural(forms: Plural, count: number, locale: string): string {
  const category = rulesFor(locale).select(count);
  return forms[category] ?? forms.other;
}

export function pluralCategories(locale: string): Intl.LDMLPluralRule[] {
  return rulesFor(locale).resolvedOptions().pluralCategories;
}
