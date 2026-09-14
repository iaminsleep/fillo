
export function speechWorkerUrl(base: string): string | URL {
  if (import.meta.env.DEV) return "/src/features/speech/parakeet/parakeet.worker.ts";
  return `${base}/parakeet.worker.js`;
}
