import type { TKey } from "@/i18n";

export type SpeechEngineStatus =
  | "idle"
  | "loading-model"
  | "ready"
  | "recording"
  | "processing"
  | "error";

export type SpeechSessionStatus = "recording" | "processing" | "completed" | "cancelled";

export type SpeechRuntimeBackend = "local";

export interface SpeechResult {
  sessionId: string;
  fieldId: string;
  text: string;
}

export interface SpeechPartialResult {
  sessionId: string;
  fieldId: string;

  text: string;

  stableText: string;

  partialText: string;
  isFinal: boolean;
}

export interface SpeechMetrics {
  backend: SpeechRuntimeBackend | null;
  modelId: string;

  deviceLabel: string | null;
  lastFinalLatencyMs: number | null;
}

export type Unsubscribe = () => void;

export interface SpeechError {
  key: TKey;

  code: string;
  params?: Record<string, string | number>;
  cause?: unknown;
}
