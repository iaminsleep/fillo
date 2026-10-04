import { RUSSIAN_YES, RUSSIAN_TRUE } from "@/i18n/documentLanguage";
import { DEFAULT_DATE_FORMAT, formatFieldDate, parseFieldDate } from "@/lib/fieldFormat";
import type { FieldSource, TemplateField, TemplatePage } from "@/types";
import type { ContextKey, ContextSchema, EntityKind } from "./context";

export function allFields(pages: TemplatePage[]): TemplateField[] {
  return pages.flatMap((page) => page.fields);
}

export function keyFor(schema: ContextSchema | null, source: FieldSource): ContextKey | null {
  if (!schema) return null;
  const sameKind = (key: ContextKey) => !source.entity || key.kind === source.entity;
  return (
    schema.keys.find((key) => key.key === source.key && sameKind(key)) ??
    schema.keys.find((key) => key.aliases?.includes(source.key) && sameKind(key)) ??
    null
  );
}

export function boundFields(
  pages: TemplatePage[],
  kind: EntityKind,
  schema: ContextSchema | null,
): TemplateField[] {
  return allFields(pages).filter((field) => {
    const source = field.source;
    if (source?.kind !== "context") return false;
    if (source.entity) return source.entity === kind;
    return keyFor(schema, source)?.kind === kind;
  });
}

export interface EditedField {
  id: string;
  label: string;
  value: string;
}

export interface SwitchPlan {

  borrowed: string[];

  edited: EditedField[];
}

export function planSubjectSwitch(
  pages: TemplatePage[],
  kind: EntityKind,
  schema: ContextSchema | null,
  values: Record<string, string>,
  contextFilled: string[],
): SwitchPlan {
  const fields = boundFields(pages, kind, schema);
  const borrowed = fields.filter((f) => contextFilled.includes(f.id) || !(values[f.id] ?? ""));
  return {
    borrowed: borrowed.map((f) => f.id),
    edited: fields
      .filter((f) => !borrowed.includes(f))
      .map((f) => ({ id: f.id, label: f.label || f.id, value: values[f.id] ?? "" })),
  };
}

function dateFor(field: TemplateField, value: string, language: string): string {
  const iso = parseFieldDate(value) ?? value;
  if (field.type === "date") return iso;
  return formatFieldDate(iso, DEFAULT_DATE_FORMAT, language);
}

const TRUE_WORDS = new Set(["true", "1", "yes", "y", RUSSIAN_YES, RUSSIAN_TRUE, "on"]);

export function readsAsTrue(value: string): boolean {
  return TRUE_WORDS.has(value.trim().toLowerCase());
}

function booleanFor(field: TemplateField, value: string, words: YesNo): string {
  const yes = readsAsTrue(value);
  if (field.type === "checkbox") return yes ? "true" : "";
  return yes ? words.yes : words.no;
}

export interface YesNo {
  yes: string;
  no: string;
}

export function contextValuesForFields(
  fields: TemplateField[],
  resolved: Record<EntityKind, Record<string, string>>,
  schema: ContextSchema | null = null,
  language = "ru",

  words: YesNo = { yes: "yes", no: "no" },
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) {
    const source = field.source;
    if (source?.kind !== "context") continue;

    const entry = keyFor(schema, source);
    const kind = source.entity ?? entry?.kind;
    if (!kind) continue;

    const value = resolved[kind]?.[entry?.key ?? source.key];

    if (value === undefined || value === "") continue;

    out[field.id] =
      entry?.type === "date"
        ? dateFor(field, value, language)
        : entry?.type === "boolean"
          ? booleanFor(field, value, words)
          : field.type === "checkbox"
            ?

              (readsAsTrue(value) ? "true" : "")
            : value;
  }
  return out;
}
