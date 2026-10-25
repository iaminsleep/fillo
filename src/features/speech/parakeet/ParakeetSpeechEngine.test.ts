import { beforeEach, describe, expect, it, vi } from "vitest";
import { ParakeetSpeechEngine } from "./ParakeetSpeechEngine";
import type { FromWorker, ToWorker } from "./protocol";
import type { TemplateField } from "@/types";

class FakeWorker {
  sent: ToWorker[] = [];
  onmessage: ((event: MessageEvent<FromWorker>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;

  postMessage(message: ToWorker) {
    this.sent.push(message);
    if (message.type === "load") this.reply({ type: "ready" });
  }
  reply(message: FromWorker) {
    this.onmessage?.({ data: message } as MessageEvent<FromWorker>);
  }
  sessions(): string[] {
    return this.sent.filter((m) => m.type === "session").map((m) => m.sessionId);
  }
  terminate() {}
}

let worker: FakeWorker;
vi.stubGlobal(
  "Worker",
  class {
    constructor() {
      return worker as unknown as Worker;
    }
  },
);

function fakeAudio() {
  const listeners = new Set<(chunk: Float32Array) => void>();
  return {
    isRecording: false,
    totalSamples: 0,
    ring: null as never,
    async start() {
      this.isRecording = true;
    },
    stop() {
      this.isRecording = false;
    },
    onChunk(cb: (chunk: Float32Array) => void) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    speak(samples = 8_000) {
      const pcm = new Float32Array(samples).fill(0.2);
      for (const cb of listeners) cb(pcm);
    },

    quiet(samples = 8_000) {
      for (const cb of listeners) cb(new Float32Array(samples));
    },
  };
}

const field = (id: string): TemplateField =>
  ({ id, type: "text", multiline: false, options: undefined }) as TemplateField;

const urls = { encoder: "e", decoder: "d", tokenizer: "t" };

const WORKER = "/speech-model/parakeet.worker.js";

beforeEach(() => {
  worker = new FakeWorker();
});

describe("Routes transcripts to their session fields", () => {
  it("drops a partial addressed to a session that has been left", async () => {
    const audio = fakeAudio();
    const engine = new ParakeetSpeechEngine(urls, WORKER, audio as never);
    const heard: string[] = [];
    engine.onPartialResult((p) => heard.push(`${p.fieldId}:${p.text}`));

    const first = await engine.startSession("a", field("a"));
    worker.reply({ type: "partial", sessionId: first.sessionId, text: "hello" });
    expect(heard).toEqual(["a:hello"]);

    const handoff = engine.handoffSession(first.sessionId, "b", field("b"));
    worker.reply({ type: "partial", sessionId: first.sessionId, text: "hello again" });
    worker.reply({ type: "final", sessionId: first.sessionId, text: "hello" });
    await handoff;

    expect(heard).toEqual(["a:hello", "a:hello"]);
  });

  it("Starts each field with an empty audio buffer", async () => {
    const audio = fakeAudio();
    const engine = new ParakeetSpeechEngine(urls, WORKER, audio as never);
    const first = await engine.startSession("a", field("a"));

    const handoff = engine.handoffSession(first.sessionId, "b", field("b"));
    worker.reply({ type: "final", sessionId: first.sessionId, text: "first field" });
    const { session } = await handoff;

    expect(worker.sessions()).toHaveLength(2);
    expect(session?.sessionId).not.toBe(first.sessionId);
    expect(session?.fieldId).toBe("b");
  });

  it("Tags audio with the session active at capture", async () => {
    const audio = fakeAudio();
    const engine = new ParakeetSpeechEngine(urls, WORKER, audio as never);
    const first = await engine.startSession("a", field("a"));
    audio.speak();

    const handoff = engine.handoffSession(first.sessionId, "b", field("b"));
    worker.reply({ type: "final", sessionId: first.sessionId, text: "one" });
    const { session } = await handoff;
    audio.speak();

    const addressed = worker.sent.filter((m) => m.type === "audio").map((m) => m.sessionId);
    expect(addressed).toEqual([first.sessionId, session!.sessionId]);
  });

  it("stops sending audio once the field is finished with", async () => {
    const audio = fakeAudio();
    const engine = new ParakeetSpeechEngine(urls, WORKER, audio as never);
    const session = await engine.startSession("a", field("a"));

    const done = engine.finalizeSession(session.sessionId);
    worker.reply({ type: "final", sessionId: session.sessionId, text: "ready" });
    await done;

    audio.speak();
    expect(worker.sent.filter((m) => m.type === "audio")).toHaveLength(0);
    expect(audio.isRecording).toBe(false);
  });

  it("stops feeding the model once the operator stops talking", async () => {
    const audio = fakeAudio();
    const engine = new ParakeetSpeechEngine(urls, WORKER, audio as never);
    const session = await engine.startSession("a", field("a"));
    const sent = (type: string) => worker.sent.filter((m) => m.type === type).length;

    audio.quiet();
    audio.quiet();
    expect(sent("audio")).toBe(0);

    audio.speak();
    expect(sent("audio")).toBe(1);

    audio.quiet();
    expect(sent("audio")).toBe(2);
    audio.quiet();
    audio.quiet();
    audio.quiet();
    expect(sent("audio")).toBe(2);

    expect(sent("segment")).toBe(1);

    engine.abortSession(session.sessionId);
  });

  it("starts a new phrase when the operator speaks again", async () => {
    const audio = fakeAudio();
    const engine = new ParakeetSpeechEngine(urls, WORKER, audio as never);
    const session = await engine.startSession("a", field("a"));

    audio.speak();
    audio.quiet();
    audio.quiet();
    audio.quiet();
    audio.speak();

    expect(worker.sent.filter((m) => m.type === "audio")).toHaveLength(3);
    expect(worker.sent.filter((m) => m.type === "segment")).toHaveLength(1);

    engine.abortSession(session.sessionId);
  });

  it("reports how much of the model has come down", async () => {
    const engine = new ParakeetSpeechEngine(urls, WORKER, fakeAudio() as never);
    const seen: number[] = [];
    engine.onLoadProgress((percent) => seen.push(percent));
    await engine.initialize();

    worker.reply({ type: "progress", loaded: 320, total: 640 });
    expect(seen).toEqual([50]);
    expect(engine.getLoadProgress()).toBe(50);
  });

  it("Reports a local runtime", async () => {
    const engine = new ParakeetSpeechEngine(urls, WORKER, fakeAudio() as never);
    await engine.initialize();
    expect(engine.getBackend()).toBe("local");
  });
});
