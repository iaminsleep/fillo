import type { DocumentStorage, GeneratedDocumentRecord } from "@/storage";
import { canCarryValue, matchFields, type FieldMatch } from "@/lib/labelMatch";
import type { TemplateField } from "@/types";

export const CROSS_TEMPLATE_WINDOW_MS = 2 * 60 * 60 * 1000;

export const MAX_CROSS_CANDIDATES = 3;

export interface CarryOffer {

  fromDocument: string | null;
  at: string;
  pairs: FieldMatch[];
}

export async function findCarryOffer(
  storage: DocumentStorage,
  templateId: string,
  fields: readonly TemplateField[],
  values: Record<string, string>,
  now: Date = new Date(),
): Promise<CarryOffer | null> {
  const history = (await storage.listGeneratedDocuments())
    .filter((d) => d.values && Object.keys(d.values).length > 0)

    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  let looked = 0;
  for (const record of history) {
    if (record.template_id === templateId) {
      const pairs = matchById(fields, record.values, values);
      if (pairs.length > 0) return { fromDocument: null, at: record.created_at, pairs };
      continue;
    }

    if (now.getTime() - Date.parse(record.created_at) > CROSS_TEMPLATE_WINDOW_MS) continue;
    if (looked >= MAX_CROSS_CANDIDATES) continue;
    looked += 1;

    const source = await sourceFields(storage, record);
    if (!source) continue;
    const pairs = matchFields(fields, source, record.values, values);
    if (pairs.length > 0) {
      return { fromDocument: record.template_name, at: record.created_at, pairs };
    }
  }
  return null;
}

async function sourceFields(
  storage: DocumentStorage,
  record: GeneratedDocumentRecord,
): Promise<TemplateField[] | null> {
  try {
    const tpl = await storage.getTemplate(record.template_id);
    return tpl.content.pages.flatMap((p) => p.fields);
  } catch {

    return null;
  }
}

function matchById(
  fields: readonly TemplateField[],
  previous: Record<string, string>,
  values: Record<string, string>,
): FieldMatch[] {
  const out: FieldMatch[] = [];
  for (const field of fields) {
    if ((values[field.id] ?? "").trim()) continue;
    const value = previous[field.id] ?? "";
    if (!canCarryValue(field, field, value)) continue;
    out.push({ targetId: field.id, sourceId: field.id, label: field.label ?? field.id, value });
  }
  return out;
}
