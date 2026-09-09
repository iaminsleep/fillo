import type { TemplateField } from "@/types";
import type { SpeechSessionStatus } from "./SpeechState";

export type FieldSnapshot = Pick<TemplateField, "type" | "options" | "multiline">;

export interface SpeechSession {
  sessionId: string;
  fieldId: string;
  fieldSnapshot: FieldSnapshot;
  startedAt: number;
  status: SpeechSessionStatus;
  abortController: AbortController;
}

let sessionCounter = 0;

export function createSpeechSession(fieldId: string, field: TemplateField): SpeechSession {
  sessionCounter += 1;
  return {
    sessionId: `speech-${sessionCounter}-${Date.now()}`,
    fieldId,
    fieldSnapshot: snapshotField(field),
    startedAt: Date.now(),
    status: "recording",
    abortController: new AbortController(),
  };
}

export function snapshotField(field: TemplateField): FieldSnapshot {
  return {
    type: field.type,
    options: field.options,
    multiline: field.multiline,
  };
}
