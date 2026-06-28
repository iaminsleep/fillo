import type { DocumentMeta, TemplateResponse, TemplateSummary } from "@/types";
import type { DocumentStorage, FillDraftRecord } from "@/storage/DocumentStorage";
import { isFieldFilled } from "@/lib/fillPreview";

export interface TemplateCatalogItem {
  summary: TemplateSummary;
  document: DocumentMeta | null;
  template: TemplateResponse | null;
  filename: string;
  page_count: number;
  field_count: number;

  draft: FillDraftRecord | null;

  filled_count: number;
}

export async function loadTemplateCatalog(storage: DocumentStorage): Promise<TemplateCatalogItem[]> {
  const list = await storage.listTemplates();
  return Promise.all(
    list.map(async (summary) => {
      let document: DocumentMeta | null = null;
      let template: TemplateResponse | null = null;
      let draft: FillDraftRecord | null = null;
      try {
        document = await storage.getDocument(summary.document_id);
      } catch {
        document = null;
      }
      try {
        template = await storage.getTemplate(summary.id);
      } catch {
        template = null;
      }
      try {
        draft = await storage.getFillDraft(summary.id);
      } catch {
        draft = null;
      }
      const fields = template?.content.pages.flatMap((page) => page.fields) ?? [];
      const values = draft?.values ?? {};
      return {
        summary,
        document,
        template,
        draft,
        filename: document?.filename ?? summary.document_id,
        page_count: document?.page_count ?? template?.content.pages.length ?? 0,
        field_count: fields.length,
        filled_count: fields.filter((f) => isFieldFilled(f, values[f.id])).length,
      };
    }),
  );
}

export function unfinished(items: TemplateCatalogItem[]): TemplateCatalogItem[] {
  return items
    .filter((item) => item.filled_count > 0)
    .sort((a, b) => (b.draft?.updatedAt ?? 0) - (a.draft?.updatedAt ?? 0));
}
