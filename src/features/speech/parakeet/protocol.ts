

export interface ModelUrls {
  encoder: string;
  decoder: string;
  tokenizer: string;
}

export type ToWorker =
  | { type: "load"; urls: ModelUrls }
  | { type: "session"; sessionId: string }
  | { type: "audio"; sessionId: string; pcm: Float32Array }
  | { type: "segment"; sessionId: string }
  | { type: "final"; sessionId: string }
  | { type: "abort"; sessionId: string };

export type FromWorker =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "partial"; sessionId: string; text: string }
  | { type: "final"; sessionId: string; text: string }
  | { type: "error"; sessionId?: string; message: string; stack?: string };
