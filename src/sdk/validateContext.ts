import type { ContextPage, ContextSchema, EntityKind } from "./context";

export function schemaProblems(schema: ContextSchema): string[] {
  const out: string[] = [];
  const kinds = new Set(schema.kinds.map((kind) => kind.kind));
  const seen = new Set<string>();
  const live = new Set(schema.keys.map((key) => key.key));

  for (const kind of schema.kinds) {
    if (!kind.kind) out.push("[fillo] context.schema(): a kind with no `kind`");
  }

  for (const key of schema.keys) {
    if (!key.key || !key.label) {
      out.push(`[fillo] context.schema(): a key with no ${key.key ? "label" : "key"}`);
      continue;
    }
    const id = `${key.kind}.${key.key}`;
    if (seen.has(id)) out.push(`[fillo] context.schema(): duplicate key "${key.key}"`);
    seen.add(id);

    if (!kinds.has(key.kind)) {
      out.push(
        `[fillo] context.schema(): key "${key.key}" is filed under kind "${key.kind}", which kinds does not list`,
      );
    }
    for (const alias of key.aliases ?? []) {

      if (live.has(alias)) {
        out.push(`[fillo] context.schema(): "${key.key}" lists "${alias}" as an alias, but that key exists`);
      }
    }
  }
  return out;
}

export function listProblems(kind: EntityKind, page: ContextPage, asked?: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();

  for (const item of page.items) {
    if (!item.id || !item.label) {
      out.push(`[fillo] context.list("${kind}"): a record with no ${item.id ? "label" : "id"}`);
      continue;
    }
    if (seen.has(item.id)) out.push(`[fillo] context.list("${kind}"): duplicate record "${item.id}"`);
    seen.add(item.id);
    if (item.kind !== kind) {
      out.push(`[fillo] context.list("${kind}"): record "${item.id}" says it is a "${item.kind}"`);
    }
  }

  if (asked !== undefined && page.cursor === asked) {
    out.push(`[fillo] context.list("${kind}"): returned the cursor it was given`);
  }
  return out;
}

export function resolveProblems(
  kind: EntityKind,
  id: string,
  values: Record<string, string>,
  schema: ContextSchema | null,
): string[] {
  const out: string[] = [];
  const known = new Set(
    (schema?.keys ?? [])
      .filter((key) => key.kind === kind)
      .flatMap((key) => [key.key, ...(key.aliases ?? [])]),
  );

  for (const [key, value] of Object.entries(values)) {
    if (typeof value !== "string") {
      out.push(`[fillo] context.resolve("${kind}", "${id}"): "${key}" is not a string`);
      continue;
    }
    if (schema && !known.has(key)) {
      out.push(
        `[fillo] context.resolve("${kind}", "${id}") returned "${key}", which schema() does not list for "${kind}". Add it, or list it under the aliases of an existing key.`,
      );
      continue;
    }

    const entry = schema?.keys.find((k) => k.kind === kind && k.key === key);
    if (entry?.type === "date" && value !== "" && !ISO_DATE.test(value.trim())) {
      out.push(
        `[fillo] context.resolve("${kind}", "${id}") returned "${key}" as "${value}". A key typed "date" is expected in ISO: 2018-03-14.`,
      );
    }
  }
  return out;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
