export const MONTHS: Record<string, string[]> = {
  ru: [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

export const RUSSIAN_STANDALONE_MONTHS = [
  "январь",
  "февраль",
  "март",
  "апрель",
  "май",
  "июнь",
  "июль",
  "август",
  "сентябрь",
  "октябрь",
  "ноябрь",
  "декабрь",
];

export const RUSSIAN_YES = "да";
export const RUSSIAN_TRUE = "истина";

export const RUSSIAN_DATE_LABEL =
  /(?:дата|рожд|(?:^|[^\p{L}\p{N}_])д\.?\s*р\.?(?![\p{L}\p{N}_])|год(?![\p{L}\p{N}_]))/iu;

export function normalizeRussianLetters(text: string): string {
  return text.replace(/ё/g, "е");
}
