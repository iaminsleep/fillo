import type { Locale } from "@/i18n";

const dateTime = new Map<string, Intl.DateTimeFormat>();
const dateOnly = new Map<string, Intl.DateTimeFormat>();
const relative = new Map<string, Intl.RelativeTimeFormat>();

function cached<T>(store: Map<string, T>, locale: Locale, build: () => T): T {
  let found = store.get(locale);
  if (!found) {
    found = build();
    store.set(locale, found);
  }
  return found;
}

const NO_DATE = "—";

function asDate(value: string | Date): Date | null {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: string | Date, locale: Locale): string {
  const date = asDate(value);
  if (!date) return NO_DATE;
  return cached(dateTime, locale, () =>
    new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  ).format(date);
}

export function formatDate(value: string | Date, locale: Locale): string {
  const date = asDate(value);
  if (!date) return NO_DATE;
  return cached(dateOnly, locale, () =>
    new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }),
  ).format(date);
}

export function formatRelative(value: string | Date, locale: Locale): string {
  const date = asDate(value);
  if (!date) return NO_DATE;

  const format = cached(relative, locale, () =>
    new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }),
  );

  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return format.format(0, "minute");
  if (minutes < 60) return format.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return format.format(-hours, "hour");
  const days = Math.round(hours / 24);
  if (days < 7) return format.format(-days, "day");

  return formatDate(date, locale);
}
