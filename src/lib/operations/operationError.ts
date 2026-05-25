import type { TKey, Translate, TranslateParams } from "@/i18n";

export class OperationError extends Error {
  constructor(

    public readonly code: string,

    public readonly detail: string,
    public readonly params?: TranslateParams,
    public readonly status?: number,
  ) {

    super(code);
    this.name = "OperationError";
  }
}

const PHRASES: Record<string, TKey> = {
  "file.empty": "operationErrors.fileEmpty",
  "file.too_large": "operationErrors.fileTooLarge",
  "file.not_pdf": "operationErrors.fileNotPdf",
  "asset.unnamed": "operationErrors.assetUnnamed",
  "asset.empty": "operationErrors.assetEmpty",
  "asset.too_large": "operationErrors.assetTooLarge",
  "asset.too_many": "operationErrors.assetTooMany",
  "template.invalid": "operationErrors.templateInvalid",
  "detect.failed": "operationErrors.detectFailed",
  "render.failed": "operationErrors.renderFailed",
  "pages.invalid_request": "operationErrors.pagesInvalidRequest",
  "pages.none_kept": "operationErrors.pagesNoneKept",
  "pages.rotation_count": "operationErrors.pagesRotationCount",
  "pages.number_not_integer": "operationErrors.pagesNumberNotInteger",
  "pages.out_of_range": "operationErrors.pagesOutOfRange",
  "pages.rotation_not_integer": "operationErrors.pagesRotationNotInteger",
  "pages.rotation_not_quarter": "operationErrors.pagesRotationNotQuarter",
  "pages.edit_failed": "operationErrors.pagesEditFailed",

};

export function phraseFor(code: string): TKey | null {
  return PHRASES[code] ?? null;
}

export function operationErrorMessage(err: unknown, t: Translate): string {
  if (!(err instanceof OperationError)) {
    return t("operationErrors.unknown", { code: "-" });
  }
  const key = phraseFor(err.code);

  if (key) return t(key, { code: err.code, ...err.params });
  if (import.meta.env.DEV || err.code !== "operation.unknown") {
    console.warn(`[fillo] Unmapped error "${err.code}" (${err.detail})`);
  }
  return t("operationErrors.unknown", { code: err.code });
}
