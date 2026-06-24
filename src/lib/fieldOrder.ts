import type { TemplateField, TemplatePage } from "@/types";

export const LINE_TOLERANCE = 6;

export interface OrderedField {
  id: string;
  page: number;
}

export function compareFields(a: TemplateField, b: TemplateField): number {
  const sameLine = Math.abs(a.y - b.y) <= LINE_TOLERANCE;
  if (!sameLine) return a.y - b.y;
  if (a.x !== b.x) return a.x - b.x;

  return a.id.localeCompare(b.id);
}

export function fieldsInReadingOrder(pages: TemplatePage[]): OrderedField[] {
  return pages.flatMap((page) =>
    [...page.fields].sort(compareFields).map((field) => ({ id: field.id, page: page.page })),
  );
}

export function fieldEntriesInReadingOrder(
  pages: TemplatePage[],
): Array<{ field: TemplateField; page: number }> {
  return pages.flatMap((page) =>
    [...page.fields].sort(compareFields).map((field) => ({ field, page: page.page })),
  );
}
