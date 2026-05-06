import type { TKey } from "@/i18n";

export type FieldType = "text" | "multiline" | "date" | "checkbox" | "select" | "signature";

export type CandidateFilter = "all" | "high" | "review";

export interface PageInfo {
  page: number;
  width: number;
  height: number;
}

export interface DocumentMeta {
  id: string;
  filename: string;
  page_count: number;
  pages: PageInfo[];
  created_at: string;
}

export type InkColor = "black" | "red" | "blue";

export type Hand = "off" | "slanted";

export const HAND_OPTIONS: { value: Hand; key: TKey }[] = [
  { value: "off", key: "hand.off" },
  { value: "slanted", key: "hand.slanted" },
];

export interface FieldStyle {
  font_family: string;
  font_size: number;
  font_weight: "normal" | "bold";

  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  align: "left" | "center" | "right";
  color?: InkColor | string;

  hand?: Hand;

  line_height?: number | null;
}

export interface FieldSource {
  kind: "context";

  entity?: string | null;

  key: string;
}

export interface TemplateField {
  id: string;
  type: FieldType;
  label?: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  style: FieldStyle;
  required: boolean;
  multiline: boolean;

  options?: string[] | null;

  date_format?: string | null;
  confidence?: number | null;

  source?: FieldSource | null;
}

export interface TemplatePage {
  page: number;
  width: number;
  height: number;
  fields: TemplateField[];
}

export interface TemplateDocument {
  schema_version: 1;
  template_id: string;
  version: number;
  document_id: string;
  pages: TemplatePage[];
}

export interface TemplateResponse {
  id: string;
  document_id: string;
  current_version: number;
  draft_saved_at: string;
  draft_has_unversioned_changes: boolean;
  created_at: string;
  updated_at: string;
  content: TemplateDocument;
}

export interface TemplateSummary {
  id: string;
  document_id: string;
  current_version: number;
  created_at: string;
  updated_at: string;
}

export interface TemplateVersionSummary {
  version: number;
  created_at: string;
  name?: string | null;
  description?: string | null;
  is_checkpoint: boolean;
  changes: ChangeSummary;
}

export interface ChangeSummary {
  fields_added: number;
  fields_removed: number;
  fields_moved: number;
  fields_resized: number;
  styles_changed: number;
}

export type FieldChangeType = "added" | "removed" | "moved" | "resized" | "style_changed";

export interface FieldRect {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FieldDiff {
  id: string;
  label?: string | null;
  changes: FieldChangeType[];
  old_rect?: FieldRect | null;
  new_rect?: FieldRect | null;
}

export interface TemplateDiffResponse {
  template_id: string;
  base_version: number;
  compare_version: number;
  changes: ChangeSummary;
  fields: FieldDiff[];
}

export interface FieldCandidate {
  id: string;
  page: number;
  suggested_id: string;
  label?: string | null;
  type: FieldType;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  source: string;

  line_height?: number | null;

  line_pitch?: number | null;
}

export interface DetectFieldsResponse {
  candidates: FieldCandidate[];
}

export function defaultStyle(): FieldStyle {
  return {
    font_family: "handwriting",
    font_size: 12,
    font_weight: "normal",
    align: "left",
    color: "black",
  };
}

export const FIELD_TYPE_KEYS: Record<FieldType, TKey> = {
  text: "fieldType.text",
  multiline: "fieldType.multiline",
  date: "fieldType.date",
  checkbox: "fieldType.checkbox",
  select: "fieldType.select",
  signature: "fieldType.signature",
};

export const INK_COLORS: { value: InkColor; key: TKey; swatch: string }[] = [
  { value: "black", key: "ink.black", swatch: "#1A1A1A" },
  { value: "red", key: "ink.red", swatch: "#C62828" },
  { value: "blue", key: "ink.blue", swatch: "#1565C0" },
];

export const REGULAR_FONT_FAMILIES = [
  { value: "times_new_roman", key: "font.timesNewRoman" },
  { value: "arial", key: "font.arial" },
] as const satisfies readonly { value: string; key: TKey }[];

export const HANDWRITING_FONT_FAMILIES = [
  { value: "handwriting", key: "font.handwriting1" },
  { value: "handwriting_2", key: "font.handwriting2" },
  { value: "handwriting_3", key: "font.handwriting3" },

] as const satisfies readonly { value: string; key: TKey }[];

export const FONT_FAMILIES = [...REGULAR_FONT_FAMILIES, ...HANDWRITING_FONT_FAMILIES] as const;

export type FontFamilyValue = (typeof FONT_FAMILIES)[number]["value"];

export function isHandwritingFont(family: string): boolean {
  return HANDWRITING_FONT_FAMILIES.some((f) => f.value === family);
}

export function supportsHandJitter(family: string): boolean {
  return isHandwritingFont(family) || family.startsWith("custom:");
}

export function defaultFontForCategory(category: "regular" | "handwriting"): FontFamilyValue {
  return category === "handwriting" ? "handwriting" : "times_new_roman";
}

export const HIGH_CONFIDENCE = 0.75;
export const GRID_SIZE = 2.5;
