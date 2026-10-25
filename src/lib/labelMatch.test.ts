import { describe, expect, it } from "vitest";
import { canCarryValue, labelsMatch, matchFields, normaliseLabel } from "./labelMatch";
import type { FieldType, TemplateField } from "@/types";

function field(id: string, label: string | null, type: FieldType = "text", extra = {}): TemplateField {
  return {
    id,
    type,
    label,
    x: 0,
    y: 0,
    width: 100,
    height: 18,
    style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
    required: false,
    multiline: type === "multiline",
    ...extra,
  } as TemplateField;
}

const n = normaliseLabel;

describe("Label normalization", () => {
  it("ignores case, punctuation and spacing", () => {
    expect(n("FML:")).toBe(n("fml"));
    expect(n("Date  of birth ")).toBe(n("Date of birth"));
    expect(n("First, middle, last")).toBe(n("First middle last"));
  });

  it("Preserves label qualifiers", () => {
    expect(labelsMatch(n("Mother name"), n("FML"))).toBe(false);
    expect(labelsMatch(n("FML"), n("Mother name"))).toBe(false);
    expect(labelsMatch(n("Name (mother)"), n("Name (father)"))).toBe(false);
  });

  it("expands an abbreviation into its words", () => {
    expect(labelsMatch(n("FML"), n("First middle last"))).toBe(true);
    expect(labelsMatch(n("DOB"), n("date of birth"))).toBe(true);
  });

  it("Limits abbreviation matches", () => {

    expect(labelsMatch(n("FML"), n("Phonemic awareness"))).toBe(false);
    expect(labelsMatch(n("DOB"), n("Child date of birth"))).toBe(false);
  });

  it("refuses a one-character caption outright", () => {
    expect(labelsMatch(n("N"), n("N"))).toBe(false);

    expect(labelsMatch(n("№"), n("№"))).toBe(true);
  });
});

describe("Compatible destination fields", () => {
  const text = field("a", "FML");
  it("never carries a signature, in either direction", () => {
    expect(canCarryValue(field("s", "Signature", "signature"), field("t", "Signature", "signature"), "sig_1")).toBe(false);
    expect(canCarryValue(field("s", "Signature", "signature"), text, "sig_1")).toBe(false);
  });

  it("never carries a tick", () => {
    expect(canCarryValue(field("s", "Agreed", "checkbox"), field("t", "Agreed", "checkbox"), "true")).toBe(false);
  });

  it("carries a date only into a date, whatever the two formats", () => {
    const from = field("s", "Date", "date", { date_format: "DD.MM.YYYY" });
    const to = field("t", "Date", "date", { date_format: "D MMMM YYYY" });
    expect(canCarryValue(from, to, "2019-04-07")).toBe(true);
    expect(canCarryValue(from, text, "2019-04-07")).toBe(false);
  });

  it("carries into a list only a value the list offers", () => {
    const to = field("t", "Sex", "select", { options: ["M", "F"] });
    expect(canCarryValue(field("s", "Sex", "text"), to, "M")).toBe(true);
    expect(canCarryValue(field("s", "Sex", "text"), to, "male")).toBe(false);
  });

  it("refuses a two-line value where only one line prints", () => {
    const from = field("s", "Symptoms", "multiline");
    expect(canCarryValue(from, text, "first\nsecond")).toBe(false);
    expect(canCarryValue(from, text, "one line")).toBe(true);
  });

  it("refuses an empty value", () => {
    expect(canCarryValue(text, field("t", "FML"), "   ")).toBe(false);
  });
});

describe("matching one form against another", () => {
  it("carries a value across a caption written differently", () => {
    const pairs = matchFields(
      [field("t1", "First, middle, last")],
      [field("s1", "FML")],
      { s1: "James Carter" },
      {},
    );
    expect(pairs).toEqual([
      { targetId: "t1", sourceId: "s1", label: "First, middle, last", value: "James Carter" },
    ]);
  });

  it("Skips duplicate target labels", () => {
    const pairs = matchFields(
      [field("t1", "FML"), field("t2", "FML")],
      [field("s1", "FML")],
      { s1: "James Carter" },
      { t1: "Maya Brooks" },
    );
    expect(pairs).toEqual([]);
  });

  it("Skips duplicate source labels", () => {
    const pairs = matchFields(
      [field("t1", "FML")],
      [field("s1", "FML"), field("s2", "FML")],
      { s1: "Carter", s2: "Brooks" },
      {},
    );
    expect(pairs).toEqual([]);
  });

  it("Skips filled fields", () => {
    const pairs = matchFields(
      [field("t1", "FML")],
      [field("s1", "FML")],
      { s1: "Carter" },
      { t1: "Brooks" },
    );
    expect(pairs).toEqual([]);
  });

  it("skips an unlabelled field", () => {
    expect(matchFields([field("t1", null)], [field("s1", null)], { s1: "x" }, {})).toEqual([]);
  });

  it("keeps the order the target was given in", () => {
    const pairs = matchFields(
      [field("t1", "Phone"), field("t2", "Address")],
      [field("s1", "Address"), field("s2", "Phone")],
      { s1: "Boston", s2: "+7" },
      {},
    );
    expect(pairs.map((p) => p.targetId)).toEqual(["t1", "t2"]);
  });
});
