import type { FilloWorkspaceDB } from "../indexeddb/db";
import { getWorkspaceDb } from "../indexeddb/db";
import { StorageError } from "../errors";
import { keyField, withKey, type ListQuery, type RecordStore, type Write } from "./RecordStore";

type Collection = keyof Pick<
  FilloWorkspaceDB,
  | "documents"
  | "templates"
  | "templateVersions"
  | "fillDrafts"
  | "generatedDocuments"
  | "settings"
  | "customFonts"
  | "signatures"
  | "snippets"
  | "blobs"
>;

interface AnyTable {
  get(id: string): Promise<unknown>;
  put(value: unknown): Promise<unknown>;
  delete(id: string): Promise<void>;
  toArray(): Promise<unknown[]>;
  where(index: string): { equals(value: string): { toArray(): Promise<unknown[]> } };
  schema: { indexes: { keyPath: string | string[] | undefined }[] };
}

export class DexieRecordStore implements RecordStore {
  constructor(private readonly db: FilloWorkspaceDB = getWorkspaceDb()) {}

  private table(collection: string): AnyTable {
    const table = this.db[collection as Collection];
    if (!table) {
      throw new StorageError("errors.unknown", "unknown", undefined, `unknown collection: ${collection}`);
    }
    return table as unknown as AnyTable;
  }

  async get<T>(collection: string, id: string): Promise<T | null> {
    return ((await this.table(collection).get(id)) as T) ?? null;
  }

  async list<T>(collection: string, query?: ListQuery): Promise<T[]> {
    const table = this.table(collection);
    let rows: Record<string, unknown>[];

    if (query?.where && isIndexed(table, query.where.field)) {

      rows = (await table
        .where(query.where.field)
        .equals(query.where.value)
        .toArray()) as Record<string, unknown>[];
    } else {
      rows = (await table.toArray()) as Record<string, unknown>[];
      if (query?.where) {
        const { field, value } = query.where;
        rows = rows.filter((row) => row[field] === value);
      }
    }

    if (query?.orderBy) {
      const { field, direction } = query.orderBy;
      const sign = direction === "desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => compare(a[field], b[field]) * sign);
    }
    if (query?.limit !== undefined) rows = rows.slice(0, query.limit);
    return rows as T[];
  }

  async put(collection: string, id: string, value: unknown): Promise<void> {
    await this.table(collection).put(withKey(collection, id, value));
  }

  async delete(collection: string, id: string): Promise<void> {
    await this.table(collection).delete(id);
  }

  async batch(writes: Write[]): Promise<void> {
    const tables = [...new Set(writes.map((w) => w.collection))].map(
      (name) => this.db[name as Collection],
    );
    await this.db.transaction("rw", tables, async () => {
      for (const write of writes) {
        if (write.op === "put") {
          await this.put(write.collection, write.id, write.value);
        } else if (write.op === "delete") {
          await this.delete(write.collection, write.id);
        } else {
          const doomed = await this.list<Record<string, unknown>>(write.collection, {
            where: write.where,
          });
          for (const row of doomed) {
            await this.delete(write.collection, String(row[keyField(write.collection)]));
          }
        }
      }
    });
  }

  async batchWithBlobs(
    writes: Array<{
      collection: string;
      id: string;
      value: unknown;
      blob?: { key: string; data: ArrayBuffer };
    }>,
  ): Promise<void> {
    const tables = [
      ...new Set(writes.map((write) => write.collection)),
      "blobs",
    ].map((name) => this.db[name as Collection]);
    await this.db.transaction("rw", tables, async () => {
      for (const write of writes) {
        if (write.blob) await this.putBlob(write.blob.key, write.blob.data);
        await this.put(write.collection, write.id, write.value);
      }
    });
  }

  async getBlob(id: string): Promise<ArrayBuffer | null> {
    return (await this.db.blobs.get(id))?.data ?? null;
  }

  async putBlob(id: string, data: ArrayBuffer): Promise<void> {
    await this.db.blobs.put({ key: id, data });
  }

  async deleteBlob(id: string): Promise<void> {
    await this.db.blobs.delete(id);
  }

  async deleteEverything(): Promise<void> {

    await this.db.transaction("rw", this.db.tables, async () => {
      for (const table of this.db.tables) await table.clear();
    });
  }
}

function isIndexed(table: AnyTable, field: string): boolean {
  return table.schema.indexes.some((index) => index.keyPath === field);
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""));
}
