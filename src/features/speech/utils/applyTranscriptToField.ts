import { RUSSIAN_YES, RUSSIAN_TRUE } from "@/i18n/documentLanguage";
import type { FieldSnapshot } from "../core/SpeechSession";

export function normalizeTranscript(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function applyTranscriptToField(field: FieldSnapshot, transcript: string): string {
  const t = normalizeTranscript(transcript);
  if (!t) return "";

  if (field.type === "checkbox") {
    const lower = t.toLowerCase();
    const yes =
      lower.includes(RUSSIAN_YES) ||
      lower.includes(RUSSIAN_TRUE) ||
      lower.includes("true");
    if (yes) return "true";
    return "";
  }

  if (field.type === "select") {
    const opts = field.options ?? [];
    const hit =
      opts.find((o) => t.toLowerCase().includes(o.toLowerCase())) ??
      opts.find((o) => o.toLowerCase().includes(t.toLowerCase()));
    return hit ?? "";
  }

  return t;
}
