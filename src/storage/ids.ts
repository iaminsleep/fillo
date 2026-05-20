
export function newId(prefix: "doc" | "tpl" | "rnd" | "font" | "sig" | "snip"): string {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${prefix}_${hex}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
