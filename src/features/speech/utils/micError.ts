import type { SpeechError } from "../core/SpeechState";

export function micErrorMessage(err: unknown): SpeechError {
  if (err instanceof DOMException && err.name === "NotAllowedError") {
    return { key: "speechErrors.micDenied", code: "speech.mic_denied" };
  }
  if (err instanceof DOMException && err.name === "NotFoundError") {
    return { key: "speechErrors.micMissing", code: "speech.mic_missing" };
  }
  return { key: "speechErrors.micNoAccess", code: "speech.mic_no_access" };
}
