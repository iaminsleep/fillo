import { fallbackLinePitch } from "@/lib/fieldMetrics";
import type { InkColor, TemplateField } from "@/types";
import { INK_COLORS } from "@/types";

export const FIELD_PLACEHOLDER_CLASS = "text-placeholder-ink";
export const FIELD_PLACEHOLDER_INPUT_CLASS = "placeholder:text-placeholder-ink";

export function previewFontFamily(family: string): string {

  if (family.startsWith("custom:")) return `"${family}", Arial, Helvetica, sans-serif`;
  switch (family) {
    case "handwriting":
      return "var(--font-handwriting)";
    case "handwriting_2":
      return "var(--font-handwriting-2)";
    case "handwriting_3":
      return "var(--font-handwriting-3)";
    case "times_new_roman":
      return "var(--font-times)";
    case "arial":
      return "var(--font-arial)";
    default:
      return "var(--font-arial)";
  }
}

export function inkCss(color?: InkColor | string | null): string {
  const key = color ?? "black";
  if (typeof key === "string" && /^#[0-9a-fA-F]{6}$/.test(key)) return key;
  return INK_COLORS.find((c) => c.value === key)?.swatch ?? "#1A1A1A";
}

export function isFieldFilled(field: TemplateField, value: string | undefined): boolean {
  if (field.type === "checkbox") return value === "true";
  return Boolean(value?.trim());
}

export function alignItemsClass(field: TemplateField): string {
  if (field.style.align === "center") return "justify-center";
  if (field.style.align === "right") return "justify-end";
  return "justify-start";
}

export interface FieldPreviewStyle {
  fontFamily: string;
  color: string;
  textAlign: "left" | "center" | "right";
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  textDecorationLine: string;
}

export function fieldPreviewStyle(field: TemplateField): FieldPreviewStyle {
  const family = field.style.font_family;
  const color = field.style.color ?? "black";

  const decoration = [
    field.style.underline ? "underline" : null,
    field.style.strikethrough ? "line-through" : null,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    fontFamily: previewFontFamily(family),
    color: inkCss(color),
    textAlign: field.style.align,
    fontWeight: field.style.font_weight === "bold" ? "bold" : "normal",
    fontStyle: field.style.italic ? "italic" : "normal",
    textDecorationLine: decoration || "none",
  };
}

export function isMultilineField(field: TemplateField): boolean {
  return field.type === "multiline" || Boolean(field.multiline);
}

export const FIELD_PAD_PT = 1;

export function fieldPadPx(scale: number): number {
  return FIELD_PAD_PT * scale;
}

export function fieldFontSizePx(field: TemplateField, scale: number): number {
  return Math.max(4 * scale, field.style.font_size * scale);
}

export function fieldLineHeightPx(field: TemplateField, scale: number): number {
  if (!isMultilineField(field)) return fieldFontSizePx(field, scale);
  const pitch = field.style.line_height ?? fallbackLinePitch(field.style.font_size);
  return pitch * scale;
}
