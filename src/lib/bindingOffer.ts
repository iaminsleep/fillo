import { labelsMatch, uniqueByLabel } from "@/lib/labelMatch";
import type { ContextKey } from "@/sdk/context";
import type { TemplateField } from "@/types";

export interface BindingProposal {
  fieldId: string;
  fieldLabel: string;
  entity: string;
  key: string;
  keyLabel: string;
}

export function canBindKey(field: TemplateField, key: ContextKey): boolean {
  if (field.type === "signature" || field.type === "checkbox") return false;
  if (field.type === "date" || key.type === "date") {
    return field.type === "date" && key.type === "date";
  }
  if (key.type === "multiline" && field.type !== "multiline" && !field.multiline) return false;
  return true;
}

export function proposeBindings(
  fields: readonly TemplateField[],
  keys: readonly ContextKey[],
): BindingProposal[] {
  const byCaption = uniqueByLabel(fields);
  const byKeyLabel = uniqueByLabel(
    keys.map((key) => ({ id: `${key.kind}.${key.key}`, label: key.label }) as TemplateField),
  );
  const entries = new Map(keys.map((key) => [`${key.kind}.${key.key}`, key]));

  const out: BindingProposal[] = [];
  const taken = new Set<string>();

  for (const [caption, field] of byCaption) {
    if (field.source) continue;
    for (const [keyCaption, stub] of byKeyLabel) {
      if (taken.has(keyCaption)) continue;
      if (!labelsMatch(caption, keyCaption)) continue;
      const key = entries.get(stub.id);
      if (!key || !canBindKey(field, key)) continue;
      taken.add(keyCaption);
      out.push({
        fieldId: field.id,
        fieldLabel: field.label ?? field.id,
        entity: key.kind,
        key: key.key,
        keyLabel: key.label,
      });
      break;
    }
  }
  return out;
}
