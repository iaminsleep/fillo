import type { TemplateField } from "@/types";
import type {
  SpeechEngineStatus,
  SpeechPartialResult,
  SpeechError,
  SpeechResult,
  SpeechRuntimeBackend,
  Unsubscribe,
} from "./SpeechState";
import type { SpeechSession } from "./SpeechSession";

export interface SpeechEngine {

  initialize(onProgress?: (pct: number) => void): Promise<void>;
  isReady(): boolean;
  getStatus(): SpeechEngineStatus;
  getLoadProgress(): number;

  getBackend(): SpeechRuntimeBackend | null;
  getModelId(): string | null;

  startSession(fieldId: string, field: TemplateField): Promise<SpeechSession>;
  stopSession(sessionId: string): Promise<SpeechResult | null>;
  finalizeSession(sessionId: string): Promise<SpeechResult | null>;

  handoffSession(
    sessionId: string,
    nextFieldId: string,
    nextField: TemplateField,
  ): Promise<{ result: SpeechResult | null; session: SpeechSession | null }>;
  abortSession(sessionId: string): void;
  cancelAll(): Promise<void>;

  getActiveSessionId(): string | null;

  onStateChange(cb: (status: SpeechEngineStatus) => void): Unsubscribe;

  onLoadProgress?(cb: (percent: number) => void): Unsubscribe;
  onPartialResult(cb: (result: SpeechPartialResult) => void): Unsubscribe;
  onError(cb: (error: SpeechError) => void): Unsubscribe;
}
