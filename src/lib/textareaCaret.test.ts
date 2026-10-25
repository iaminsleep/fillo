

import { afterEach, describe, expect, it } from "vitest";
import { hasAdjacentLine, moveCaretToAdjacentLine } from "./textareaCaret";

function textarea(value: string, width = 200): HTMLTextAreaElement {
  const el = document.createElement("textarea");
  el.value = value;
  Object.defineProperty(el, "clientWidth", { value: width, configurable: true });
  document.body.appendChild(el);
  return el;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Unmeasurable field", () => {
  it("Returns no adjacent line at the boundary", () => {
    const el = textarea("first line\nsecond line");
    el.setSelectionRange(0, 0);

    expect(hasAdjacentLine(el, false)).toBe(false);
    expect(hasAdjacentLine(el, true)).toBe(false);
  });

  it("Leaves the caret at the last line", () => {
    const el = textarea("first line\nsecond line");
    el.setSelectionRange(4, 4);
    expect(moveCaretToAdjacentLine(el, false)).toBe(false);
    expect(el.selectionStart).toBe(4);
  });

  it("treats a field with no width as unmeasurable", () => {

    const el = textarea("sample text", 0);
    expect(hasAdjacentLine(el, false)).toBe(false);
  });

  it("leaves no mirror behind in the document", () => {
    const el = textarea("text");
    const before = document.body.childElementCount;
    hasAdjacentLine(el, false);
    moveCaretToAdjacentLine(el, true);
    expect(document.body.childElementCount).toBe(before);
  });

  it("copes with an empty field", () => {
    const el = textarea("");
    expect(hasAdjacentLine(el, false)).toBe(false);
    expect(moveCaretToAdjacentLine(el, false)).toBe(false);
  });
});
