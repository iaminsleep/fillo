import { beforeEach, describe, expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import { FilloWorkspaceDB } from "../indexeddb/db";
import { DexieRecordStore } from "./DexieRecordStore";
import { describeRecordStore } from "@/testing/recordStoreContract";

describe("Dexie record store", () => {
  let db: FilloWorkspaceDB;

  beforeEach(async () => {
    db = new FilloWorkspaceDB(`contract_${Math.random().toString(36).slice(2)}`);
    await db.open();
  });

  describeRecordStore(() => new DexieRecordStore(db));

  it("Queries indexed fields by index", async () => {
    const store = new DexieRecordStore(db);
    const indexed = vi.spyOn(db.templates, "where");
    await store.put("templates", "a", { id: "a", document_id: "doc_1" });

    await store.list("templates", { where: { field: "document_id", value: "doc_1" } });
    expect(indexed).toHaveBeenCalledWith("document_id");
  });

  it("Scans the table for unindexed fields", async () => {
    const store = new DexieRecordStore(db);
    const indexed = vi.spyOn(db.templates, "where");
    await store.put("templates", "a", { id: "a", draft_saved_at: "2026-01-01" });

    const found = await store.list("templates", {
      where: { field: "draft_saved_at", value: "2026-01-01" },
    });
    expect(indexed).not.toHaveBeenCalled();
    expect(found).toHaveLength(1);
  });
});
