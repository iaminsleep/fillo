import type { Dictionary } from "./dictionary/ru";
import type { Plural, PluralForms } from "./plural";

type Leaf = string | Plural;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends Leaf ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

export type TKey = Paths<Dictionary>;

export type TranslationOverrides<T = Dictionary> = {
  [K in keyof T]?: T[K] extends Plural
    ? PluralForms
    : T[K] extends string
      ? string
      : TranslationOverrides<T[K]>;
};
