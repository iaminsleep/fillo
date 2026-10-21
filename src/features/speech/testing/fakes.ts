import type { FromWorker, ToWorker } from "../parakeet/protocol";

export class FakeWorker {
  static built: FakeWorker[] = [];

  static get last(): FakeWorker | null {
    return FakeWorker.built.at(-1) ?? null;
  }

  static reset(): void {
    FakeWorker.built = [];
  }

  sent: ToWorker[] = [];
  onmessage: ((event: MessageEvent<FromWorker>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;

  constructor() {
    FakeWorker.built.push(this);
  }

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

  get session(): string {
    const open = this.sessions();
    if (open.length === 0) throw new Error("no session has been opened");
    return open[open.length - 1];
  }

  partial(text: string, sessionId = this.session) {
    this.reply({ type: "partial", sessionId, text });
  }

  final(text: string, sessionId = this.session) {
    this.reply({ type: "final", sessionId, text });
  }

  terminate() {}
}

export class FakeAudio {
  recording = false;
  private listeners = new Set<(c: Float32Array) => void>();

  get isRecording() {
    return this.recording;
  }

  async start() {
    this.recording = true;
  }

  stop() {
    this.recording = false;
  }

  onChunk(cb: (c: Float32Array) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  speak(samples = 8_000) {
    const chunk = new Float32Array(samples).fill(0.3);
    for (const cb of this.listeners) cb(chunk);
  }
}
