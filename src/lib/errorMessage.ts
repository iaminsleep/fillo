import { OperationError, operationErrorMessage } from "@/lib/operations/operationError";
import { StorageError, userFacingStorageMessage } from "@/storage";
import type { TKey, Translate } from "@/i18n";

export function userFacingMessage(err: unknown, t: Translate, fallback: TKey): string {
  if (err instanceof OperationError) return operationErrorMessage(err, t);
  if (err instanceof StorageError) return userFacingStorageMessage(err, t);
  return t(fallback);
}
