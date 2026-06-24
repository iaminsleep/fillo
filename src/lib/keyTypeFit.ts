import type { ContextKey } from "@/sdk/context";
import type { FieldType, TemplateField } from "@/types";

export function betterFieldType(field: TemplateField, key: ContextKey | null): FieldType | null {
  if (!key) return null;
  if (key.type === "boolean") return field.type === "checkbox" ? null : "checkbox";
  if (field.type !== "checkbox") return null;
  return key.type === "date" ? "date" : key.type === "multiline" ? "multiline" : "text";
}
