import { useT } from "@/i18n";

export interface FieldNaming {
  field: string;
  check: string;
  [prefix: string]: string;
}

export function fieldDisplayName(
  label: string | null | undefined,
  suggestedId: string,
  naming: FieldNaming,
): string {
  if (label && label.trim()) return label.trim();
  const match = /^([a-z]+)_(\d+)$/.exec(suggestedId);
  const word = match && naming[match[1]];
  return word ? `${word}_${match[2]}` : suggestedId;
}

export function useFieldNaming(): FieldNaming {
  const t = useT();
  return { field: t("fieldName.field"), check: t("fieldName.check") };
}
