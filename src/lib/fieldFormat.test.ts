import { describe, expect, it } from "vitest";
import {
  checkboxMark,
  checkboxMarks,
  DATE_FORMAT_EXAMPLE,
  DATE_FORMATS,
  formatFieldDate,
  parseFieldDate,
  selectOptions,
} from "@/lib/fieldFormat";

const russianMonth = (month: number, standalone = false) =>
  new Intl.DateTimeFormat("ru", {
    month: "long",
    ...(standalone ? {} : { day: "numeric" }),
    timeZone: "UTC",
  }).formatToParts(new Date(Date.UTC(2026, month - 1, 1)))
    .find((part) => part.type === "month")!.value;

const august = `30 ${russianMonth(8)} 2026`;
const january = `5 ${russianMonth(1)} 2026`;

const CASES: [string, string, string][] = [
  ["2026-08-30", "DD.MM.YYYY", "30.08.2026"],
  ["2026-08-30", "DD.MM.YY", "30.08.26"],
  ["2026-08-30", "DD/MM/YYYY", "30/08/2026"],
  ["2026-08-30", "YYYY-MM-DD", "2026-08-30"],
  ["2026-08-30", "D MMMM YYYY", august],
  ["2026-01-05", "D MMMM YYYY", january],
];

describe("formatFieldDate", () => {
  it.each(CASES)("%s in %s is %s", (value, format, expected) => {
    expect(formatFieldDate(value, format)).toBe(expected);
  });

  it("Defaults to day-first date formatting", () => {
    expect(formatFieldDate("2026-08-30")).toBe("30.08.2026");
    expect(formatFieldDate("2026-08-30", null)).toBe("30.08.2026");
  });

  it("leaves anything that is not a date alone", () => {

    expect(formatFieldDate("until requested", "DD.MM.YYYY")).toBe("until requested");
    expect(formatFieldDate("30.08", "DD.MM.YYYY")).toBe("30.08");
  });

  it("writes the month in the document's language", () => {
    expect(formatFieldDate("2026-08-30", "D MMMM YYYY", "ru")).toBe(august);
    expect(formatFieldDate("2026-08-30", "D MMMM YYYY", "en")).toBe("30 August 2026");

    expect(formatFieldDate("2026-08-30", "DD.MM.YYYY", "en")).toBe("30.08.2026");
  });

  it("Formats every supported date type", () => {
    for (const format of DATE_FORMATS) {
      expect(formatFieldDate(DATE_FORMAT_EXAMPLE, format)).not.toBe(DATE_FORMAT_EXAMPLE + " unknown");
      expect(formatFieldDate(DATE_FORMAT_EXAMPLE, format)).not.toBe("");
    }
  });
});

describe("parseFieldDate", () => {
  it("takes what a hand types", () => {
    expect(parseFieldDate("30.08.2026")).toBe("2026-08-30");
    expect(parseFieldDate("5.1.2026")).toBe("2026-01-05");
    expect(parseFieldDate("30/08/2026")).toBe("2026-08-30");
    expect(parseFieldDate("30-08-2026")).toBe("2026-08-30");
    expect(parseFieldDate("2026-08-30")).toBe("2026-08-30");
  });

  it("reads a two-digit year as this century", () => {
    expect(parseFieldDate("30.08.26")).toBe("2026-08-30");
  });

  it("refuses a day that does not exist", () => {
    expect(parseFieldDate("31.02.2026")).toBeNull();
    expect(parseFieldDate("30.13.2026")).toBeNull();
    expect(parseFieldDate("2026-02-31")).toBeNull();
  });

  it("knows about leap years", () => {
    expect(parseFieldDate("29.02.2024")).toBe("2024-02-29");
    expect(parseFieldDate("29.02.2026")).toBeNull();
  });

  it("reads a month written out", () => {
    expect(parseFieldDate(august)).toBe("2026-08-30");
    expect(parseFieldDate(january)).toBe("2026-01-05");

    expect(parseFieldDate(`1 ${russianMonth(3, true)} 2026`)).toBe("2026-03-01");
    expect(parseFieldDate(`3 ${russianMonth(2).toUpperCase()} 2026`)).toBe("2026-02-03");
  });

  it("reads back everything the formatter writes", () => {

    for (const format of DATE_FORMATS) {
      const shown = formatFieldDate(DATE_FORMAT_EXAMPLE, format);
      expect(parseFieldDate(shown), `${format} → ${shown}`).toBe(DATE_FORMAT_EXAMPLE);
    }
  });

  it("says no to text", () => {
    expect(parseFieldDate("")).toBeNull();
    expect(parseFieldDate("tomorrow")).toBeNull();
    expect(parseFieldDate("30 Unknown 2026")).toBeNull();
    expect(parseFieldDate("30.08")).toBeNull();
  });
});

describe("checkboxMarks", () => {
  it("ticks with ✓ and leaves the blank empty by default", () => {
    expect(checkboxMarks({ options: null })).toEqual({ on: "✓", off: "" });
    expect(checkboxMark({ options: null }, true)).toBe("✓");
    expect(checkboxMark({ options: null }, false)).toBe("");
  });

  it("uses whatever the form asks for", () => {
    const field = { options: ["Yes", "No"] };
    expect(checkboxMark(field, true)).toBe("Yes");
    expect(checkboxMark(field, false)).toBe("No");
  });

  it("Preserves the unspecified size default", () => {
    expect(checkboxMarks({ options: ["×"] })).toEqual({ on: "×", off: "" });
  });
});

describe("selectOptions", () => {
  it("keeps the choices in the order they were written", () => {
    expect(selectOptions({ options: ["yes", "no", "not sure"] })).toEqual([
      "yes",
      "no",
      "not sure",
    ]);
  });

  it("leaves out a row that has not been named yet", () => {

    expect(selectOptions({ options: ["yes", "", "  "] })).toEqual(["yes"]);
  });

  it("offers the same text once", () => {
    expect(selectOptions({ options: ["yes", "yes "] })).toEqual(["yes"]);
  });

  it("copes with a field that has no list at all", () => {
    expect(selectOptions({ options: null })).toEqual([]);
  });
});
