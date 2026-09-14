import type { TemplateField } from "@/types";
import { AudioCaptureService } from "../audio/AudioCaptureService";
import { CONTINUE_DICTATION_ON_NAVIGATE } from "../config";
import type { SpeechEngine } from "../core/SpeechEngine";
import { createSpeechSession, type SpeechSession } from "../core/SpeechSession";
import type {
  SpeechEngineStatus,
  SpeechError,
  SpeechPartialResult,
  SpeechResult,
  SpeechRuntimeBackend,
  Unsubscribe,
} from "../core/SpeechState";
import { applyTranscriptToField } from "../utils/applyTranscriptToField";
import { micErrorMessage } from "../utils/micError";
import {
  recordFinalLatency,
  setSpeechBackend,
  setSpeechDeviceLabel,
  setSpeechModelId,
} from "../utils/performance";
import type { FromWorker, ModelUrls, ToWorker } from "./protocol";

const CHUNK_SAMPLES = 8_000;

const SILENCE_RMS = 0.006;

const TAIL_CHUNKS = 1;

const PAUSE_CHUNKS = 3;

function loudEnough(pcm: Float32Array): boolean {
  let sum = 0;
  for (const sample of pcm) sum += sample * sample;
  return Math.sqrt(sum / pcm.length) >= SILENCE_RMS;
}

export class ParakeetSpeechEngine implements SpeechEngine {
  private worker: Worker | null = null;
  private status: SpeechEngineStatus = "idle";
  private loadProgress = 0;
  private activeSession: SpeechSession | null = null;
  private unsubChunk: (() => void) | null = null;
  private ready: Promise<void> | null = null;
  private resolveReady: (() => void) | null = null;
  private rejectReady: ((reason: Error) => void) | null = null;

  private pendingFinal = new Map<string, (text: string) => void>();

  private pending: Float32Array[] = [];
  private pendingSamples = 0;

  private heardSpeech = false;

  private quietChunks = 0;

  private readonly stateListeners = new Set<(status: SpeechEngineStatus) => void>();
  private readonly partialListeners = new Set<(result: SpeechPartialResult) => void>();
  private readonly errorListeners = new Set<(error: SpeechError) => void>();
  private readonly progressListeners = new Set<(percent: number) => void>();

  constructor(
    private readonly urls: ModelUrls,

    private readonly workerAt: string | URL,
    private readonly audio: AudioCaptureService = new AudioCaptureService(),
  ) {}

  async initialize(onProgress?: (pct: number) => void): Promise<void> {
    if (this.ready) return this.ready;
    this.setStatus("loading-model");
    const worker = new Worker(this.workerAt, { type: "module" });
    this.worker = worker;
    this.ready = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });

    worker.onmessage = (event: MessageEvent<FromWorker>) => this.receive(event.data, onProgress);
    worker.onerror = (event) => {
      this.fail(event.error instanceof Error ? event.error : new Error(event.message || "worker failed"));
    };
    this.send({ type: "load", urls: this.urls });
    return this.ready;
  }

  private receive(message: FromWorker, onProgress?: (pct: number) => void): void {
    if (message.type === "progress") {
      this.loadProgress = message.total ? Math.round((message.loaded / message.total) * 100) : 0;
      onProgress?.(this.loadProgress);
      for (const cb of this.progressListeners) cb(this.loadProgress);
      return;
    }
    if (message.type === "ready") {
      this.loadProgress = 100;
      setSpeechBackend("local");
      setSpeechModelId("parakeet-tdt-0.6b-v3");
      setSpeechDeviceLabel("wasm");
      this.setStatus("ready");
      this.resolveReady?.();
      return;
    }
    if (message.type === "error") {
      const error = new Error(message.message);
      if (message.stack) error.stack = message.stack;
      this.fail(error);
      return;
    }

    const session = this.activeSession;
    if (message.type === "partial") {
      if (!session || session.sessionId !== message.sessionId) return;
      const applied = applyTranscriptToField(session.fieldSnapshot, message.text);
      if (applied === null) return;
      this.emitPartial({
        sessionId: session.sessionId,
        fieldId: session.fieldId,
        text: applied,
        stableText: applied,
        partialText: "",
        isFinal: false,
      });
      return;
    }
    if (message.type === "final") {
      this.pendingFinal.get(message.sessionId)?.(message.text);
      this.pendingFinal.delete(message.sessionId);
    }
  }

  private fail(error: Error): void {
    this.setStatus("error");
    this.rejectReady?.(error);
    this.ready = null;

    this.worker?.terminate();
    this.worker = null;
    this.emitError({ key: "speechErrors.modelFailed", code: "speech.model_unavailable", cause: error });
    console.warn("[fillo] Parakeet failed", error);
  }

  private send(message: ToWorker): void {
    this.worker?.postMessage(message);
  }

  async startSession(fieldId: string, field: TemplateField): Promise<SpeechSession> {
    await this.initialize();
    if (this.activeSession) await this.finalizeSession(this.activeSession.sessionId);

    if (!this.audio.isRecording) {
      try {
        await this.audio.start();
      } catch (err) {
        this.setStatus("ready");
        this.emitError({ ...micErrorMessage(err), cause: err });
        throw err;
      }
    }

    const session = createSpeechSession(fieldId, field);
    this.activeSession = session;
    this.resetPhrase();
    this.send({ type: "session", sessionId: session.sessionId });
    this.startCapture();
    this.setStatus("recording");
    return session;
  }

  private startCapture(): void {
    if (this.unsubChunk) return;
    this.unsubChunk = this.audio.onChunk((chunk) => {

      this.pending.push(new Float32Array(chunk));
      this.pendingSamples += chunk.length;

      const session = this.activeSession;
      if (!session) {
        this.trimPending();
        return;
      }
      if (this.pendingSamples >= CHUNK_SAMPLES) this.flush(session.sessionId);
    });
  }

  private resetPhrase(): void {
    this.heardSpeech = false;
    this.quietChunks = 0;
  }

  private trimPending(): void {
    const cap = CHUNK_SAMPLES * 10;
    while (this.pendingSamples > cap && this.pending.length > 1) {
      this.pendingSamples -= this.pending.shift()!.length;
    }
  }

  private flush(sessionId: string): void {
    if (this.pendingSamples === 0) return;
    const pcm = new Float32Array(this.pendingSamples);
    let at = 0;
    for (const part of this.pending) {
      pcm.set(part, at);
      at += part.length;
    }
    this.pending = [];
    this.pendingSamples = 0;

    if (loudEnough(pcm)) {
      this.quietChunks = 0;
      this.heardSpeech = true;
      this.send({ type: "audio", sessionId, pcm });
      return;
    }

    if (!this.heardSpeech) return;

    this.quietChunks += 1;
    if (this.quietChunks <= TAIL_CHUNKS) {
      this.send({ type: "audio", sessionId, pcm });
      return;
    }
    if (this.quietChunks === PAUSE_CHUNKS) {
      this.send({ type: "segment", sessionId });
      this.heardSpeech = false;
    }
  }

  private stopCapture(): void {
    this.unsubChunk?.();
    this.unsubChunk = null;
    this.pending = [];
    this.pendingSamples = 0;
  }

  stopSession(sessionId: string): Promise<SpeechResult | null> {
    return this.finalizeSession(sessionId);
  }

  async finalizeSession(sessionId: string): Promise<SpeechResult | null> {
    const result = await this.finalizeInternal(sessionId, { releaseMic: true });
    this.setStatus("ready");
    return result;
  }

  async handoffSession(
    sessionId: string,
    nextFieldId: string,
    nextField: TemplateField,
  ): Promise<{ result: SpeechResult | null; session: SpeechSession | null }> {
    const wasRecording = this.audio.isRecording;
    const result = await this.finalizeInternal(sessionId, { releaseMic: false });

    if (!CONTINUE_DICTATION_ON_NAVIGATE || !wasRecording || !this.audio.isRecording) {
      if (this.audio.isRecording) this.audio.stop();
      this.stopCapture();
      this.setStatus("ready");
      return { result, session: null };
    }

    const session = createSpeechSession(nextFieldId, nextField);
    this.activeSession = session;
    this.resetPhrase();

    this.send({ type: "session", sessionId: session.sessionId });
    this.setStatus("recording");
    return { result, session };
  }

  private async finalizeInternal(
    sessionId: string,
    opts: { releaseMic: boolean },
  ): Promise<SpeechResult | null> {
    const session = this.activeSession;
    if (!session || session.sessionId !== sessionId) return null;
    if (session.status !== "recording") return null;

    session.status = "processing";
    this.setStatus("processing");
    const startedAt = performance.now();

    this.flush(sessionId);

    this.activeSession = null;

    if (opts.releaseMic) {
      this.stopCapture();
      this.audio.stop();
    }

    const text = await new Promise<string>((resolve) => {
      this.pendingFinal.set(sessionId, resolve);
      this.send({ type: "final", sessionId });

      setTimeout(() => {
        if (this.pendingFinal.delete(sessionId)) resolve("");
      }, 10_000);
    });
    recordFinalLatency(Math.round(performance.now() - startedAt));

    session.status = "completed";
    const applied = applyTranscriptToField(session.fieldSnapshot, text);
    if (!applied) return null;

    this.emitPartial({
      sessionId: session.sessionId,
      fieldId: session.fieldId,
      text: applied,
      stableText: applied,
      partialText: "",
      isFinal: true,
    });

    return {
      sessionId: session.sessionId,
      fieldId: session.fieldId,
      text: applied,
    };
  }

  abortSession(sessionId: string): void {
    if (this.activeSession?.sessionId !== sessionId) return;
    this.activeSession = null;
    this.send({ type: "abort", sessionId });
    this.stopCapture();
    if (this.audio.isRecording) this.audio.stop();
    this.setStatus("ready");
  }

  async cancelAll(): Promise<void> {
    const session = this.activeSession;
    if (session) this.abortSession(session.sessionId);
    this.stopCapture();
    if (this.audio.isRecording) this.audio.stop();
  }

  getActiveSessionId(): string | null {
    return this.activeSession?.sessionId ?? null;
  }

  isReady(): boolean {
    return this.status === "ready" || this.status === "recording" || this.status === "processing";
  }
  getStatus(): SpeechEngineStatus {
    return this.status;
  }
  getLoadProgress(): number {
    return this.loadProgress;
  }
  getBackend(): SpeechRuntimeBackend | null {
    return this.status === "idle" ? null : "local";
  }
  getModelId(): string | null {
    return "parakeet-tdt-0.6b-v3";
  }

  onStateChange(cb: (status: SpeechEngineStatus) => void): Unsubscribe {
    this.stateListeners.add(cb);
    return () => this.stateListeners.delete(cb);
  }
  onPartialResult(cb: (result: SpeechPartialResult) => void): Unsubscribe {
    this.partialListeners.add(cb);
    return () => this.partialListeners.delete(cb);
  }
  onError(cb: (error: SpeechError) => void): Unsubscribe {
    this.errorListeners.add(cb);
    return () => this.errorListeners.delete(cb);
  }
  onLoadProgress(cb: (percent: number) => void): Unsubscribe {
    this.progressListeners.add(cb);
    return () => this.progressListeners.delete(cb);
  }

  private setStatus(status: SpeechEngineStatus): void {
    if (this.status === status) return;
    this.status = status;
    for (const cb of this.stateListeners) cb(status);
  }
  private emitPartial(result: SpeechPartialResult): void {
    for (const cb of this.partialListeners) cb(result);
  }
  private emitError(error: SpeechError): void {
    for (const cb of this.errorListeners) cb(error);
  }
}
