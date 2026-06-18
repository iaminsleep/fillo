import type { FieldCandidate, TemplatePage } from "@/types";

export function pagesAfterRemoval(pages: TemplatePage[], removed: number): TemplatePage[] {
  return pages
    .filter((p) => p.page !== removed)
    .map((p) => (p.page > removed ? { ...p, page: p.page - 1 } : p));
}

export function candidatesAfterRemoval(
  candidates: FieldCandidate[],
  removed: number,
): FieldCandidate[] {
  return candidates
    .filter((c) => c.page !== removed)
    .map((c) => (c.page > removed ? { ...c, page: c.page - 1 } : c));
}

export function keepAfterRemoval(pageCount: number, removed: number): number[] {
  const keep: number[] = [];
  for (let page = 1; page <= pageCount; page += 1) {
    if (page !== removed) keep.push(page);
  }
  return keep;
}

export function pageAfterRemoval(current: number, removed: number, pageCount: number): number {
  const remaining = Math.max(1, pageCount - 1);
  const next = current > removed ? current - 1 : current;
  return Math.min(Math.max(next, 1), remaining);
}

function turnClockwise<T extends { x: number; y: number; width: number; height: number }>(
  box: T,
  pageHeight: number,
): T {
  return {
    ...box,
    x: pageHeight - (box.y + box.height),
    y: box.x,
    width: box.height,
    height: box.width,
  };
}

function quarterTurns(degrees: number): number {
  return ((Math.round(degrees / 90) % 4) + 4) % 4;
}

export function pagesAfterRotation(
  pages: TemplatePage[],
  rotated: number,
  degrees: number,
): TemplatePage[] {
  const turns = quarterTurns(degrees);
  if (turns === 0) return pages;

  return pages.map((page) => {
    if (page.page !== rotated) return page;
    let width = page.width;
    let height = page.height;
    let fields = page.fields;
    for (let i = 0; i < turns; i += 1) {
      fields = fields.map((f) => turnClockwise(f, height));
      [width, height] = [height, width];
    }
    return { ...page, width, height, fields };
  });
}

export function candidatesAfterRotation(
  candidates: FieldCandidate[],
  rotated: number,
  degrees: number,
  pageWidth: number,
  pageHeight: number,
): FieldCandidate[] {
  const turns = quarterTurns(degrees);
  if (turns === 0) return candidates;

  return candidates.map((c) => {
    if (c.page !== rotated) return c;
    let turned = c;
    let height = pageHeight;
    let width = pageWidth;
    for (let i = 0; i < turns; i += 1) {
      turned = turnClockwise(turned, height);
      [width, height] = [height, width];
    }
    return turned;
  });
}

export function pagesAfterReorder(pages: TemplatePage[], order: number[]): TemplatePage[] {
  const byNumber = new Map(pages.map((p) => [p.page, p]));
  return order
    .map((from, index) => {
      const page = byNumber.get(from);
      return page ? { ...page, page: index + 1 } : null;
    })
    .filter((p): p is TemplatePage => p !== null);
}

export function candidatesAfterReorder(
  candidates: FieldCandidate[],
  order: number[],
): FieldCandidate[] {

  const moved = new Map(order.map((from, index) => [from, index + 1]));
  return candidates
    .map((c) => {
      const to = moved.get(c.page);
      return to === undefined ? null : { ...c, page: to };
    })
    .filter((c): c is FieldCandidate => c !== null);
}

export function orderAfterMove(pageCount: number, from: number, to: number): number[] {
  const order = Array.from({ length: pageCount }, (_, i) => i + 1);
  const [moved] = order.splice(from - 1, 1);
  order.splice(Math.min(Math.max(to - 1, 0), order.length), 0, moved);
  return order;
}

export function keepAfterDuplicate(pageCount: number, source: number): number[] {
  const keep: number[] = [];
  for (let page = 1; page <= pageCount; page += 1) {
    keep.push(page);
    if (page === source) keep.push(page);
  }
  return keep;
}

export function pagesAfterDuplicate(pages: TemplatePage[], source: number): TemplatePage[] {
  const original = pages.find((p) => p.page === source);
  const taken = new Set(pages.flatMap((p) => p.fields.map((f) => f.id)));

  const shifted = pages.map((p) => (p.page > source ? { ...p, page: p.page + 1 } : p));
  if (!original) return shifted;

  const copy: TemplatePage = {
    ...original,
    page: source + 1,
    fields: original.fields.map((field) => {
      const id = uniqueId(`${field.id}_copy`, taken);
      taken.add(id);
      return { ...field, id };
    }),
  };
  return [...shifted, copy].sort((a, b) => a.page - b.page);
}

export function candidatesAfterDuplicate(
  candidates: FieldCandidate[],
  source: number,
): FieldCandidate[] {
  return candidates.map((c) => (c.page > source ? { ...c, page: c.page + 1 } : c));
}

function uniqueId(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}_${n}`)) n += 1;
  return `${base}_${n}`;
}
