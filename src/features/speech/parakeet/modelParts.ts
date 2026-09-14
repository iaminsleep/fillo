export interface SplitModel {
  size: number;
  tag: string;
  parts: { path: string; bytes: number; sha256: string }[];
}

declare const __PAGES_MODEL_PARTS__: Record<string, SplitModel> | undefined;

export function splitModel(url: string): SplitModel | undefined {
  if (typeof __PAGES_MODEL_PARTS__ === "undefined") return undefined;
  return __PAGES_MODEL_PARTS__[url];
}

export async function assembleModel(
  model: SplitModel,
  onProgress: (loaded: number) => void,
): Promise<Blob> {
  const chunks: Blob[] = [];
  let loaded = 0;
  for (const part of model.parts) {
    const response = await fetch(part.path, { mode: "same-origin" });
    if (!response.ok) throw new Error(`speech model: ${response.status} for ${part.path}`);
    const blob = await response.blob();
    if (blob.size !== part.bytes) throw new Error(`speech model: incorrect size for ${part.path}`);
    const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (sha256 !== part.sha256) throw new Error(`speech model: checksum mismatch for ${part.path}`);
    chunks.push(blob);
    loaded += blob.size;
    onProgress(loaded);
  }
  if (loaded !== model.size) throw new Error("speech model: incomplete split model");
  return new Blob(chunks);
}
