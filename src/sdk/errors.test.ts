import { describe, expect, it } from "vitest";
import { StorageError } from "@/storage/errors";
import { errorEvent } from "./errors";

describe("SDK error codes", () => {
  it("reports local storage failures", () => {
    expect(errorEvent(new StorageError("errors.unavailable", "unavailable"))).toMatchObject({
      kind: "storage",
      code: "storage.unavailable",
    });
  });

  it("Uses the caller’s code for other errors", () => {
    const failure = { key: "speechErrors.micDenied", code: "speech.mic_denied" };
    const event = errorEvent(failure, { kind: "speech", code: failure.code });
    expect(event).toMatchObject({ kind: "speech", code: "speech.mic_denied" });
    expect(event.error).toBeInstanceOf(Error);
  });

  it("Uses the default SDK error code", () => {
    expect(errorEvent(new TypeError("x is undefined"))).toMatchObject({ kind: "editor", code: "editor.failed" });
  });
});
