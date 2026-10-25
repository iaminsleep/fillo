import { describe, expect, it } from "vitest";
import { placeholderFits, repeatsPrintedLabel, textBeside, type TextBox } from "./pageText";

describe("whether a placeholder has room", () => {
  it("keeps it where five characters fit", () => {
    expect(placeholderFits(120, 14)).toBe(true);
  });

  it("drops it in a blank a few points wide", () => {

    expect(placeholderFits(30, 14)).toBe(false);
  });

  it("follows the type size, not a fixed width", () => {
    expect(placeholderFits(60, 8)).toBe(true);
    expect(placeholderFits(60, 24)).toBe(false);
  });

  it("Returns no match when dimensions are missing", () => {
    expect(placeholderFits(200, 0)).toBe(false);
  });
});

describe("whether the label only repeats the form", () => {
  it("catches the exact word printed beside it", () => {
    expect(repeatsPrintedLabel("Inspector", ["Inspector"])).toBe(true);
  });

  it("catches a shortened form of the printed line", () => {
    expect(
      repeatsPrintedLabel("Action taken", ["Action taken after the inspector report"]),
    ).toBe(true);
  });

  it("ignores punctuation and case", () => {

    expect(repeatsPrintedLabel("FML:", ["f.m.l."])).toBe(true);
    expect(repeatsPrintedLabel("Date of birth", ["date of birth, age"])).toBe(true);
  });

  it("leaves a label that says something new", () => {
    expect(repeatsPrintedLabel("Carter", ["Inspector"])).toBe(false);
  });

  it("does not match on a stray letter or two", () => {
    expect(repeatsPrintedLabel("№", ["Report no."])).toBe(false);
  });
});

const box = (text: string, x: number, y: number, width = 40, height = 10): TextBox => ({
  text,
  x,
  y,
  width,
  height,
});

describe("Text near a field", () => {
  const field = { x: 100, y: 50, width: 120, height: 14 };

  it("takes the label immediately to its left", () => {
    expect(textBeside(field, [box("Inspector", 60, 52)])).toEqual(["Inspector"]);
  });

  it("ignores a line above and a line below", () => {
    expect(textBeside(field, [box("Above", 60, 20), box("Below", 60, 90)])).toEqual([]);
  });

  it("ignores something far away on the same line", () => {
    expect(textBeside(field, [box("Far", 0, 52)])).toEqual([]);
  });
});
