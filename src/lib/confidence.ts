import type { TKey } from "@/i18n";
import { HIGH_CONFIDENCE } from "@/types";

export function confidenceLabelKey(confidence: number): TKey {
  return confidence >= HIGH_CONFIDENCE ? "sidebar.filterHigh" : "sidebar.filterReview";
}

export function confidenceShortKey(confidence: number): TKey {
  return confidence >= HIGH_CONFIDENCE ? "confidence.sure" : "sidebar.filterReview";
}
