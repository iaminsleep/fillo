export type { FieldSource } from "@/types";

export type EntityKind = string;

export interface ContextKey {

  key: string;
  kind: EntityKind;

  label: string;

  group?: string;

  type?: "text" | "multiline" | "date" | "number" | "boolean";

  example?: string;
  sensitive?: boolean;

  aliases?: string[];
}

export interface ContextKindInfo {
  kind: EntityKind;

  label?: string;

  pick?: "list" | "search";
}

export interface ContextSchema {
  kinds: ContextKindInfo[];
  keys: ContextKey[];
}

export interface ContextField {
  key: string;
  label: string;

  value?: string;

  sensitive?: boolean;
}

export interface ContextEntity {
  id: string;
  kind: EntityKind;

  label: string;

  hint?: string;
}

export interface ContextQuery {
  search?: string;

  cursor?: string;
  limit?: number;
}

export interface ContextPage {
  items: ContextEntity[];

  cursor?: string;
}

export interface ContextProvider {
  schema(): Promise<ContextSchema>;
  list(kind: EntityKind, query?: ContextQuery): Promise<ContextPage>;
  resolve(kind: EntityKind, id: string): Promise<Record<string, string>>;
}

export interface ContextRecord {
  id: string;

  kind?: EntityKind;
  label: string;
  hint?: string;

  group?: string;
  fields: ContextField[];
}

export type ContextSource = ContextRecord[] | ContextProvider;

const UNNAMED_KIND = "record";

export function asProvider(source: ContextSource): ContextProvider {
  if (!Array.isArray(source)) return source;
  const records = source;
  return {
    schema: async () => catalogueOf(records),
    list: async (kind, query) => ({ items: matching(records, kind, query) }),
    resolve: async (kind, id) => {
      const record = records.find((r) => r.id === id && kindOf(r) === kind);
      if (!record) return {};
      const values: Record<string, string> = {};
      for (const field of record.fields) {
        if (field.value !== undefined) values[field.key] = field.value;
      }
      return values;
    },
  };
}

function kindOf(record: ContextRecord): EntityKind {
  return record.kind ?? UNNAMED_KIND;
}

function catalogueOf(records: ContextRecord[]): ContextSchema {
  const keys = new Map<string, ContextKey>();
  const kinds = new Map<EntityKind, ContextKindInfo>();

  for (const record of records) {
    const kind = kindOf(record);
    if (!kinds.has(kind)) kinds.set(kind, { kind, label: record.group });
    for (const field of record.fields) {
      const id = JSON.stringify([kind, field.key]);
      if (keys.has(id)) continue;
      keys.set(id, { key: field.key, kind, label: field.label, sensitive: field.sensitive });
    }
  }
  return { kinds: [...kinds.values()], keys: [...keys.values()] };
}

function matching(
  records: ContextRecord[],
  kind: EntityKind,
  query?: ContextQuery,
): ContextEntity[] {
  const search = query?.search?.trim().toLocaleLowerCase() ?? "";
  const found = records
    .filter((record) => kindOf(record) === kind)
    .filter((record) =>
      search === ""
        ? true
        : `${record.label} ${record.hint ?? ""}`.toLocaleLowerCase().includes(search),
    )
    .map((record) => ({ id: record.id, kind, label: record.label, hint: record.hint }));
  return query?.limit ? found.slice(0, query.limit) : found;
}
