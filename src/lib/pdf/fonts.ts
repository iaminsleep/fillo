import fallbackUrl from "../../../fonts/fallback.ttf?url";
import handwritingUrl from "../../../fonts/handwriting.ttf?url";
import handwriting2Url from "../../../fonts/handwriting_2.ttf?url";
import handwriting3Url from "../../../fonts/handwriting_3.ttf?url";
import arialUrl from "../../../fonts/arial.ttf?url";
import timesUrl from "../../../fonts/times.ttf?url";

const BUILT_IN: Record<string, string> = {
  handwriting: handwritingUrl,
  handwriting_1: handwritingUrl,
  handwriting_2: handwriting2Url,
  handwriting_3: handwriting3Url,
  arial: arialUrl,
  times_new_roman: timesUrl,
  fallback: fallbackUrl,
};

const fetched = new Map<string, Promise<Uint8Array>>();

function bytesOf(url: string): Promise<Uint8Array> {
  const known = fetched.get(url);
  if (known) return known;
  const loading = fetch(url, { mode: "same-origin" })
    .then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.arrayBuffer();
    })
    .then((buffer) => new Uint8Array(buffer));
  fetched.set(url, loading);
  return loading;
}

export async function builtInFonts(families: readonly string[]): Promise<Record<string, Uint8Array>> {
  const out: Record<string, Uint8Array> = {};
  const wanted = new Set([...families, "handwriting", "fallback"]);
  await Promise.all(
    [...wanted].map(async (family) => {
      const url = BUILT_IN[family];
      if (!url) return;
      try {
        out[family] = await bytesOf(url);
      } catch {

      }
    }),
  );
  return out;
}
