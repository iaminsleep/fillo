import { describe, expect, it } from "vitest";
import { applyTranscriptToField, normalizeTranscript } from "./applyTranscriptToField";

describe("applyTranscriptToField", () => {
  it("normalizes whitespace", () => {
    expect(normalizeTranscript("  hello   world  ")).toBe("hello world");
  });

  it("maps a true value to a checked box", () => {
    expect(applyTranscriptToField({ type: "checkbox", multiline: false }, "true")).toBe("true");
  });

  it("maps select option", () => {
    expect(
      applyTranscriptToField(
        { type: "select", options: ["Red", "Blue"], multiline: false },
        "choose red",
      ),
    ).toBe("Red");
  });

  it("returns text for text fields", () => {
    expect(applyTranscriptToField({ type: "text", multiline: false }, "Hello")).toBe("Hello");
  });
});
