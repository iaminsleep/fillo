

import { describe, expect, it } from "vitest";
import { OperationError } from "@/lib/operations/operationError";
import { StorageError } from "@/storage";
import { userFacingMessage } from "./errorMessage";
import { createTranslate } from "@/i18n/translate";
import { ru } from "@/i18n/dictionary/ru";

const t = createTranslate("ru", ru);

describe("turning an error into words", () => {
  it("translates a PDF operation error", () => {
    const err = new OperationError("pages.none_kept", "At least one page must be kept");
    expect(userFacingMessage(err, t, "errors.unknown")).toBe(t("operationErrors.pagesNoneKept"));
  });

  it("Translates storage errors", () => {
    const err = new StorageError("errors.templateNotFound", "not_found");

    expect(userFacingMessage(err, t, "errors.unknown")).toBe(ru.errors.templateNotFound);
  });

  it("Uses the fallback message", () => {

    expect(userFacingMessage(new Error("kaboom"), t, "viewer.loadFailed")).toBe(
      ru.viewer.loadFailed,
    );
  });
});
