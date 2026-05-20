import type { TKey, Translate, TranslateParams } from "@/i18n";

export type StorageErrorCode =
  | "quota"
  | "unavailable"

  | "unreachable"

  | "denied"
  | "not_found"
  | "corrupt"
  | "unknown";

export class StorageError extends Error {
  constructor(
    public readonly key: TKey,
    public readonly code: StorageErrorCode = "unknown",
    public readonly params?: TranslateParams,
    cause?: unknown,
  ) {
    super(key);
    this.name = "StorageError";
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

export function mapStorageError(err: unknown): StorageError {
  if (err instanceof StorageError) return err;
  const name = err instanceof DOMException ? err.name : "";
  const msg = err instanceof Error ? err.message : String(err);
  if (name === "QuotaExceededError" || /quota/i.test(msg)) {
    return new StorageError("errors.quota", "quota", undefined, err);
  }
  if (name === "InvalidStateError" || /indexeddb|database/i.test(msg)) {
    return new StorageError("errors.unavailable", "unavailable", undefined, err);
  }
  return new StorageError("errors.unknown", "unknown", undefined, err);
}

export function userFacingStorageMessage(err: unknown, t: Translate): string {
  const mapped = mapStorageError(err);
  return t(mapped.key, mapped.params);
}
