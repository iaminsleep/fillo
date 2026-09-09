import type { SpeechMetrics, SpeechRuntimeBackend } from "../core/SpeechState";

const metrics: SpeechMetrics = {
  backend: null,
  modelId: "—",
  deviceLabel: null,
  lastFinalLatencyMs: null,
};

export function getSpeechMetrics(): Readonly<SpeechMetrics> {
  return metrics;
}

export function setSpeechBackend(backend: SpeechRuntimeBackend) {
  metrics.backend = backend;
}

export function setSpeechModelId(modelId: string) {
  metrics.modelId = modelId;
}

export function setSpeechDeviceLabel(label: string) {
  metrics.deviceLabel = label;
}

export function recordFinalLatency(ms: number) {
  metrics.lastFinalLatencyMs = ms;
}
