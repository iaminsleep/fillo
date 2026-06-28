import type {
  ChangeSummary,
  FieldChangeType,
  FieldDiff,
  FieldRect,
  TemplateDocument,
  TemplateField,
} from "@/types";

const EPS_POINTS = 1.0;

function flattenFields(template: TemplateDocument): Map<string, { page: number; field: TemplateField }> {
  const out = new Map<string, { page: number; field: TemplateField }>();
  for (const page of template.pages) {
    for (const field of page.fields) {
      out.set(field.id, { page: page.page, field });
    }
  }
  return out;
}

function rect(page: number, field: TemplateField): FieldRect {
  return { page, x: field.x, y: field.y, width: field.width, height: field.height };
}

function styleChanged(a: TemplateField, b: TemplateField): boolean {
  return (
    JSON.stringify(a.style) !== JSON.stringify(b.style) ||
    JSON.stringify(a.options ?? null) !== JSON.stringify(b.options ?? null) ||
    (a.date_format ?? null) !== (b.date_format ?? null)
  );
}

function boxesMoved(
  pageA: number,
  a: TemplateField,
  pageB: number,
  b: TemplateField,
): boolean {
  return (
    pageA !== pageB ||
    Math.abs(a.x - b.x) > EPS_POINTS ||
    Math.abs(a.y - b.y) > EPS_POINTS
  );
}

function boxesResized(a: TemplateField, b: TemplateField): boolean {
  return Math.abs(a.width - b.width) > EPS_POINTS || Math.abs(a.height - b.height) > EPS_POINTS;
}

export function diffTemplates(
  a: TemplateDocument,
  b: TemplateDocument,
): { changes: ChangeSummary; fields: FieldDiff[] } {
  const fieldsA = flattenFields(a);
  const fieldsB = flattenFields(b);
  const idsA = new Set(fieldsA.keys());
  const idsB = new Set(fieldsB.keys());

  const changes: ChangeSummary = {
    fields_added: 0,
    fields_removed: 0,
    fields_moved: 0,
    fields_resized: 0,
    styles_changed: 0,
  };
  const diffs: FieldDiff[] = [];

  for (const fid of [...idsB].filter((id) => !idsA.has(id)).sort()) {
    const { page, field } = fieldsB.get(fid)!;
    diffs.push({
      id: fid,
      label: field.label,
      changes: ["added"],
      old_rect: null,
      new_rect: rect(page, field),
    });
    changes.fields_added += 1;
  }

  for (const fid of [...idsA].filter((id) => !idsB.has(id)).sort()) {
    const { page, field } = fieldsA.get(fid)!;
    diffs.push({
      id: fid,
      label: field.label,
      changes: ["removed"],
      old_rect: rect(page, field),
      new_rect: null,
    });
    changes.fields_removed += 1;
  }

  for (const fid of [...idsA].filter((id) => idsB.has(id)).sort()) {
    const aEntry = fieldsA.get(fid)!;
    const bEntry = fieldsB.get(fid)!;
    const changeList: FieldChangeType[] = [];
    if (boxesMoved(aEntry.page, aEntry.field, bEntry.page, bEntry.field)) changeList.push("moved");
    if (boxesResized(aEntry.field, bEntry.field)) changeList.push("resized");
    if (styleChanged(aEntry.field, bEntry.field)) changeList.push("style_changed");
    if (!changeList.length) continue;

    diffs.push({
      id: fid,
      label: aEntry.field.label || bEntry.field.label,
      changes: changeList,
      old_rect: rect(aEntry.page, aEntry.field),
      new_rect: rect(bEntry.page, bEntry.field),
    });
    if (changeList.includes("moved")) changes.fields_moved += 1;
    if (changeList.includes("resized")) changes.fields_resized += 1;
    if (changeList.includes("style_changed")) changes.styles_changed += 1;
  }

  diffs.sort((x, y) => x.id.localeCompare(y.id));
  return { changes, fields: diffs };
}

export function emptyChangeSummary(): ChangeSummary {
  return {
    fields_added: 0,
    fields_removed: 0,
    fields_moved: 0,
    fields_resized: 0,
    styles_changed: 0,
  };
}
