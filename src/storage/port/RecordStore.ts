

export interface ListQuery {

  where?: { field: string; value: string };
  orderBy?: { field: string; direction?: "asc" | "desc" };
  limit?: number;
}

export type Write =
  | { op: "put"; collection: string; id: string; value: unknown }
  | { op: "delete"; collection: string; id: string }
  | { op: "deleteWhere"; collection: string; where: { field: string; value: string } };

export interface RecordStore {
  get<T>(collection: string, id: string): Promise<T | null>;
  list<T>(collection: string, query?: ListQuery): Promise<T[]>;
  put(collection: string, id: string, value: unknown): Promise<void>;
  delete(collection: string, id: string): Promise<void>;

  batch(writes: Write[]): Promise<void>;

  batchWithBlobs?(writes: Array<{
    collection: string;
    id: string;
    value: unknown;
    blob?: { key: string; data: ArrayBuffer };
  }>): Promise<void>;

  getBlob(id: string): Promise<ArrayBuffer | null>;
  putBlob(id: string, data: ArrayBuffer): Promise<void>;
  deleteBlob(id: string): Promise<void>;

  deleteEverything(): Promise<void>;
}

export function blobKey(kind: "doc" | "font" | "sig" | "gen", id: string): string {
  return `${kind}/${id}`;
}

export function keyField(collection: string): string {
  if (collection === "settings") return "key";
  if (collection === "fillDrafts") return "templateId";
  return "id";
}

export function withKey(collection: string, id: string, value: unknown): unknown {
  return { ...(value as object), [keyField(collection)]: id };
}
