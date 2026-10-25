import { describe, expect, it } from "vitest";
import {
  dedupe,
  guessType,
  joinLabelWords,
  labelAbove,
  labelLeftAt,
  mergeStacked,
  slugify,
} from "./detectFields";
import type { Box } from "./pageText";
import type { FieldCandidate } from "@/types";

const word = (text: string, x0: number, x1: number, y0 = 10): Box => ({
  x0,
  y0,
  x1,
  y1: y0 + 10,
  text,
});

const at = (over: Partial<FieldCandidate>): FieldCandidate => ({
  id: "c",
  page: 1,
  suggested_id: "f",
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  confidence: 0.8,
  source: "underscore",
  ...over,
});

describe("naming a field after its label", () => {
  it("keeps letters and drops punctuation", () => {
    expect(slugify("Last name, first name:", "x")).toBe("last_name_first_name");
    expect(slugify("Date of birth", "x")).toBe("date_of_birth");
  });

  it("Uses a fallback label", () => {

    expect(slugify("  :::  ", "field_7")).toBe("field_7");
    expect(slugify("", "field_7")).toBe("field_7");
  });
});

describe("reading labels beside blanks", () => {
  it("keeps fragments touching without adding a printed space", () => {
    expect(
      joinLabelWords([
        word("Independent", 0, 88),
        word("observers", 91, 111),
        word("3", 111.1, 116),
      ]),
    ).toBe("Independent observers3");
  });

  it("keeps spaces around raised footnote fragments", () => {
    expect(joinLabelWords([word("study,", 0, 24), word("1", 23.99, 27)])).toBe("study, 1");
    expect(joinLabelWords([word("SNA", 0, 17), word("(", 19, 22), word("o)", 21.8, 28)])).toBe(
      "SNA ( o)",
    );
    expect(joinLabelWords([word("[", 0, 5), word("R],", 5.01, 19)])).toBe("[R],");
  });

  it("drops text joined to an underscore run", () => {
    const words = [
      word("Date", 0, 20),
      word("of birth,", 24, 50),
      word("age", 53, 70.1),
      word("__", 70, 75),
    ];

    expect(labelLeftAt(words, 70, 10)).toBe("Date of birth,");
  });

  it("keeps a label separated from the underscore run", () => {
    const words = [word("Date", 0, 20), word("of birth", 24, 50), word("________", 55, 100)];

    expect(labelLeftAt(words, 55, 10)).toBe("Date of birth");
  });

  it("does not consume a nearby word before an underscore run", () => {
    const words = [
      word("Appendix", 0, 10),
      word("2", 12, 14),
      word("Sample", 16, 26),
      word("cover", 28, 38),
      word("page", 40, 50),
      word("report", 52, 62),
      word("for", 64, 74),
      word("referral", 76, 100),
      word("........", 100.3, 150),
    ];

    expect(labelLeftAt(words, 100.3, 10)).toBe(
      "Sample cover page report for referral",
    );
  });

  it("accepts a caption just beyond the rule-label reach", () => {
    const caption = word("−0.0178", 404.77, 432.99, 307.7);
    const rule = { x0: 398.7, y0: 344.1, x1: 455.8, y1: 344.1, text: "" };

    expect(labelAbove([caption], rule)).toBe("−0.0178");
  });

  it("does not use a soft hyphen alone as a rule caption", () => {
    const caption = word("­", 20, 22, 10);
    const rule = { x0: 0, y0: 40, x1: 100, y1: 40, text: "" };

    expect(labelAbove([caption], rule)).toBe("");
  });

  it("keeps text printed on an underscore word in the label", () => {
    const words = [
      word("Daniel", 0, 20),
      word("__________hours__________", 30, 100),
      word("11", 40, 45),
    ];

    expect(labelLeftAt(words, 80, 10)).toBe("Daniel 11");
  });
});

describe("one suggestion per place on the page", () => {
  it("drops a guess that sits inside a bigger one", () => {

    const block = at({ id: "block", y: 0, height: 80, confidence: 0.7 });
    const line = at({ id: "line", y: 20, height: 18, confidence: 0.92 });
    expect(dedupe([block, line]).map((c) => c.id)).toEqual(["block"]);
  });

  it("lets size decide, not confidence", () => {

    const big = at({ id: "big", x: 0, width: 120, confidence: 0.45 });
    const small = at({ id: "small", x: 6, width: 100, confidence: 0.92 });
    expect(dedupe([big, small]).map((c) => c.id)).toEqual(["big"]);
  });

  it("leaves alone what only touches", () => {
    const left = at({ id: "left", x: 0, width: 100 });
    const right = at({ id: "right", x: 90, width: 100 });
    expect(dedupe([left, right]).map((c) => c.id).sort()).toEqual(["left", "right"]);
  });

  it("never lets one page swallow another's", () => {
    const first = at({ id: "first", page: 1 });
    const second = at({ id: "second", page: 2 });
    expect(dedupe([first, second])).toHaveLength(2);
  });
});

describe("stacked blanks", () => {
  it("accepts fallback-font drift at the end of aligned lines", () => {
    const lines = [460, 464.2, 460, 464.5].map((width, index) =>
      at({ id: `line_${index}`, x: 85, y: 100 + index * 18, width, confidence: 0.92 }),
    );

    expect(mergeStacked([], lines)).toEqual([
      expect.objectContaining({ type: "multiline", source: "underscore-block" }),
    ]);
  });

  it("does not merge separate answers whose starts drift", () => {
    const rows = [
      at({ id: "yellow", x: 133.92, y: 100, width: 412.89 }),
      at({ id: "green", x: 135.96, y: 116, width: 412.89 }),
      at({ id: "blue", x: 139.31, y: 132, width: 412.93 }),
    ];

    expect(mergeStacked([], rows)).toEqual(rows);
  });
});

describe("field type", () => {
  it("recognises date labels", () => {
    expect(guessType("birth year", "blank")).toBe("date");
    expect(guessType("weather", "blank")).toBe("text");
  });
});
