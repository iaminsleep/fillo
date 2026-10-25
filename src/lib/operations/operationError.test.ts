import { describe, expect, it, vi } from "vitest";
import { OperationError, operationErrorMessage, phraseFor } from "./operationError";
import { createTranslate } from "@/i18n/translate";
import { ru } from "@/i18n/dictionary/ru";
import { en } from "@/i18n/dictionary/en";

const t = createTranslate("ru", ru);
const tEn = createTranslate("en", en);

describe("local operation errors", () => {
  it("have translated operator messages", () => {
    const err = new OperationError("pages.none_kept", "At least one page must be kept");
    expect(phraseFor("pages.none_kept")).not.toBeNull();
    expect(operationErrorMessage(err, t)).toBe(ru.operationErrors.pagesNoneKept);
    expect(operationErrorMessage(err, tEn)).toBe(en.operationErrors.pagesNoneKept);
  });

  it("fills operation parameters", () => {
    const err = new OperationError("pages.out_of_range", "No page", { page: 7, count: 3 });
    expect(operationErrorMessage(err, t)).toContain("7");
    expect(operationErrorMessage(err, t)).toContain("3");
  });

  it("has a safe message for unknown errors", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const shown = operationErrorMessage(new OperationError("something.new", "private detail"), t);
    expect(shown).toContain("something.new");
    expect(shown).not.toContain("private detail");
    warn.mockRestore();
  });
});
