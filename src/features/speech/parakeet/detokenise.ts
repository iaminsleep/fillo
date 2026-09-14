import type { fromUrls } from "parakeet.js";

type Model = Awaited<ReturnType<typeof fromUrls>>;

interface Tokenizer {
  sanitizedTokens: (string | undefined)[];
  blankId: number;
  decode: (ids: number[]) => string;
}

export function fixDetokenisation(loaded: Model): void {

  const tokenizer = (loaded as unknown as { tokenizer: Tokenizer }).tokenizer;
  tokenizer.decode = (ids: number[]) => {
    let text = "";
    for (const id of ids) {
      if (id === tokenizer.blankId) continue;
      text += tokenizer.sanitizedTokens[id] ?? "";
    }
    return text
      .replace(/^\s+/, "")
      .replace(/\s+(?=[^\p{L}\p{N}\s])/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  };
}
