import { OperationError } from "@/lib/operations/operationError";
import { StorageError } from "@/storage/errors";

export type FilloErrorKind = "storage" | "speech" | "pdf" | "context" | "assets" | "editor";

export type FilloErrorCode =
  | "storage.quota"
  | "storage.unavailable"
  | "storage.not_found"
  | "storage.corrupt"
  | "storage.unknown"
  | "speech.unsupported_browser"
  | "speech.mic_denied"
  | "speech.mic_missing"
  | "speech.mic_no_access"
  | "speech.mic_failed"
  | "speech.mic_unavailable"
  | "speech.insecure_context"
  | "speech.needs_internet"
  | "speech.language_unsupported"
  | "speech.interrupted"
  | "speech.model_unavailable"
  | "pdf.load_failed"
  | "pdf.draw_failed"
  | "context.failed"
  | "context.schema_failed"
  | "assets.sample_unavailable"
  | "editor.crashed"
  | "editor.failed"
  | (string & {});

export interface FilloErrorEvent {
  kind: FilloErrorKind;
  code: FilloErrorCode;

  error: Error;

  componentStack?: string;
}

export function errorEvent(
  error: unknown,
  otherwise: Pick<FilloErrorEvent, "kind" | "code"> = { kind: "editor", code: "editor.failed" },
): FilloErrorEvent {
  if (error instanceof OperationError) {
    return { kind: "editor", code: error.code, error };
  }
  if (error instanceof StorageError) {
    return { kind: "storage", code: storageCode(error), error };
  }
  return { ...otherwise, error: error instanceof Error ? error : new Error(otherwise.code) };
}

function storageCode(error: StorageError): FilloErrorCode {
  return error.code === "unreachable" ? "storage.unavailable" : `storage.${error.code}`;
}
