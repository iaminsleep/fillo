import type { DocumentStorage } from "./DocumentStorage";
import { WorkspaceStorage } from "./WorkspaceStorage";
import { DexieRecordStore } from "./port/DexieRecordStore";
import { getWorkspaceDb } from "./indexeddb/db";
import type { ResolvedConfig } from "@/sdk/config";

const browserStores = new Map<string, DocumentStorage>();

export function storageFor({ storage, workspace }: Pick<ResolvedConfig, "storage" | "workspace">): DocumentStorage {
  if (storage) return storage;
  const name = workspace ? `FilloWorkspaceDB_${workspace}` : "";
  let built = browserStores.get(name);
  if (!built) {
    built = new WorkspaceStorage(new DexieRecordStore(getWorkspaceDb(name || undefined)));
    browserStores.set(name, built);
  }
  return built;
}

export function createDocumentStorage({ dbName }: { dbName: string }): DocumentStorage {
  return new WorkspaceStorage(new DexieRecordStore(getWorkspaceDb(dbName)));
}

export function resetDocumentStorageForTests() {
  browserStores.clear();
}
