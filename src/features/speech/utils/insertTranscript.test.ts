import { describe, expect, it } from "vitest";
import type { FieldSnapshot } from "../core/SpeechSession";
import { composeFieldValue, spliceText, type CaretAnchor } from "./insertTranscript";

const text: FieldSnapshot = { type: "text", options: undefined, multiline: false };
const anchor = (base: string, start = base.length, end = start): CaretAnchor => ({
  fieldId: "f",
  base,
  start,
  end,
});

describe("spliceText", () => {
  it("inserts into an empty value", () => {
    expect(spliceText("", 0, 0, "new wording").value).toBe("new wording");
  });

  it("appends when the caret sits at the end", () => {
    expect(spliceText("first phrase", 12, 12, "second phrase").value).toBe(
      "first phrase second phrase",
    );
  });

  it("inserts in the middle without disturbing either side", () => {

    expect(spliceText("Patient reports", 7, 7, "often").value).toBe(
      "Patient often reports",
    );
  });

  it("replaces a selection", () => {

    expect(spliceText("old wording", 0, 12, "new wording").value).toBe("new wording");
  });

  it("replaces only the selected part", () => {
    expect(spliceText("pain in the back", 0, 4, "burning").value).toBe("burning in the back");
  });

  it("Preserves a single separating space", () => {
    expect(spliceText("first ", 7, 7, "second").value).toBe("first second");
  });

  it("lets punctuation hug the word before it", () => {
    expect(spliceText("Diagnosis .", 10, 10, "pending").value).toBe("Diagnosis pending.");
  });

  it("Removes selections without stray spaces", () => {
    expect(spliceText("one two", 0, 4, "  ").value).toBe("two");
  });

  it("puts the caret after the inserted text", () => {
    const out = spliceText("intro end", 6, 6, "middle");
    expect(out.value).toBe("intro middle end");
    expect(out.value.slice(0, out.caret)).toBe("intro middle");
  });

  it("clamps positions past the end of the value", () => {
    expect(spliceText("abc", 99, 99, "d").value).toBe("abc d");
  });
});

describe("composeFieldValue", () => {
  it("never silently drops existing text", () => {
    const before = "reviewed text";
    const out = composeFieldValue(text, anchor(before), "addition");
    expect(out.value).toContain(before);
  });

  it("Preserves the value without recognized text", () => {
    const out = composeFieldValue(text, anchor("important data"), "   ");
    expect(out.value).toBe("important data");
  });

  it("normalises whitespace inside the recognised text", () => {
    expect(composeFieldValue(text, anchor(""), "  two   words  ").value).toBe("two words");
  });

  it("replaces for select, which has no caret to insert at", () => {
    const select: FieldSnapshot = { type: "select", options: ["yes", "no"], multiline: false };
    expect(composeFieldValue(select, anchor("yes"), "no").value).toBe("no");
  });

  it("replaces for checkbox", () => {
    const checkbox: FieldSnapshot = { type: "checkbox", options: undefined, multiline: false };
    expect(composeFieldValue(checkbox, anchor(""), "true").value).toBe("true");
  });

  it("Merges partial transcripts without duplication", () => {

    const base = anchor("intro");
    const first = composeFieldValue(text, base, "phrase one");
    const second = composeFieldValue(text, base, "phrase one phrase two");
    expect(first.value).toBe("intro phrase one");
    expect(second.value).toBe("intro phrase one phrase two");
    expect(second.value.match(/phrase one/g)).toHaveLength(1);
  });
});
