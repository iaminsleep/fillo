import { expect, it } from "vitest";
import type { RecordStore } from "@/storage/port/RecordStore";

export function describeRecordStore(make: () => Promise<RecordStore> | RecordStore) {
  const store = async () => make();

  it("Returns null for missing records", async () => {
    expect(await (await store()).get("templates", "missing")).toBeNull();
  });

  it("Reads a stored record", async () => {
    const s = await store();
    await s.put("templates", "tpl_1", { id: "tpl_1", name: "Résumé" });
    expect(await s.get("templates", "tpl_1")).toMatchObject({ name: "Résumé" });
  });

  it("Replaces records on write", async () => {
    const s = await store();
    await s.put("templates", "tpl_1", { id: "tpl_1", name: "Résumé", note: "old" });
    await s.put("templates", "tpl_1", { id: "tpl_1", name: "Résumé" });
    expect(await s.get<Record<string, unknown>>("templates", "tpl_1")).not.toHaveProperty("note");
  });

  it("Deletes records idempotently", async () => {
    const s = await store();
    await s.put("templates", "tpl_1", { id: "tpl_1" });
    await s.delete("templates", "tpl_1");
    await s.delete("templates", "tpl_1");
    expect(await s.get("templates", "tpl_1")).toBeNull();
  });

  it("Lists the requested collection only", async () => {
    const s = await store();
    await s.put("templates", "tpl_1", { id: "tpl_1" });
    await s.put("documents", "doc_1", { id: "doc_1" });
    expect(await s.list("templates")).toHaveLength(1);
  });

  it("Filters by field", async () => {
    const s = await store();
    await s.put("templates", "a", { id: "a", document_id: "doc_1" });
    await s.put("templates", "b", { id: "b", document_id: "doc_2" });
    const found = await s.list<{ id: string }>("templates", {
      where: { field: "document_id", value: "doc_1" },
    });
    expect(found.map((r) => r.id)).toEqual(["a"]);
  });

  it("Sorts in both directions", async () => {
    const s = await store();
    await s.put("documents", "a", { id: "a", updated_at: "2026-01-01" });
    await s.put("documents", "b", { id: "b", updated_at: "2026-02-01" });
    const asc = await s.list<{ id: string }>("documents", { orderBy: { field: "updated_at" } });
    const desc = await s.list<{ id: string }>("documents", {
      orderBy: { field: "updated_at", direction: "desc" },
    });
    expect(asc.map((r) => r.id)).toEqual(["a", "b"]);
    expect(desc.map((r) => r.id)).toEqual(["b", "a"]);
  });

  it("Applies the limit after sorting", async () => {
    const s = await store();
    await s.put("documents", "a", { id: "a", updated_at: "2026-01-01" });
    await s.put("documents", "b", { id: "b", updated_at: "2026-02-01" });
    const top = await s.list<{ id: string }>("documents", {
      orderBy: { field: "updated_at", direction: "desc" },
      limit: 1,
    });
    expect(top.map((r) => r.id)).toEqual(["b"]);
  });

  it("Applies batch writes", async () => {
    const s = await store();
    await s.put("templates", "old", { id: "old" });
    await s.batch([
      { op: "put", collection: "templates", id: "new", value: { id: "new" } },
      { op: "delete", collection: "templates", id: "old" },
    ]);
    expect(await s.get("templates", "new")).not.toBeNull();
    expect(await s.get("templates", "old")).toBeNull();
  });

  it("Deletes matching records in a batch", async () => {
    const s = await store();
    await s.put("templateVersions", "tpl_1:1", { id: "tpl_1:1", templateId: "tpl_1" });
    await s.put("templateVersions", "tpl_1:2", { id: "tpl_1:2", templateId: "tpl_1" });
    await s.put("templateVersions", "tpl_2:1", { id: "tpl_2:1", templateId: "tpl_2" });
    await s.batch([
      {
        op: "deleteWhere",
        collection: "templateVersions",
        where: { field: "templateId", value: "tpl_1" },
      },
    ]);
    const left = await s.list<{ id: string }>("templateVersions");
    expect(left.map((r) => r.id)).toEqual(["tpl_2:1"]);
  });

  it("Preserves binary data", async () => {
    const s = await store();
    const data = new Uint8Array([0, 1, 2, 253, 254, 255]);
    await s.putBlob("doc/1", data.buffer);
    const read = await s.getBlob("doc/1");
    expect(read).not.toBeNull();
    expect([...new Uint8Array(read!)]).toEqual([...data]);
  });

  it("Returns null for missing blobs", async () => {
    expect(await (await store()).getBlob("doc/missing")).toBeNull();
  });

  it("Deletes only the requested blob", async () => {
    const s = await store();
    await s.putBlob("doc/1", new Uint8Array([1]).buffer);
    await s.putBlob("doc/2", new Uint8Array([2]).buffer);
    await s.deleteBlob("doc/1");
    expect(await s.getBlob("doc/1")).toBeNull();
    expect(await s.getBlob("doc/2")).not.toBeNull();
  });

  it("Clears records and blobs", async () => {

    const s = await store();
    await s.put("templates", "tpl_1", { id: "tpl_1" });
    await s.put("documents", "doc_1", { id: "doc_1" });
    await s.putBlob("doc/1", new Uint8Array([1]).buffer);

    await s.deleteEverything();

    expect(await s.list("templates")).toEqual([]);
    expect(await s.list("documents")).toEqual([]);
    expect(await s.getBlob("doc/1")).toBeNull();
  });

  it("Accepts writes after clearing", async () => {

    const s = await store();
    await s.put("templates", "tpl_1", { id: "tpl_1" });
    await s.deleteEverything();
    await s.put("templates", "tpl_2", { id: "tpl_2", name: "New" });
    expect(await s.get("templates", "tpl_2")).toMatchObject({ name: "New" });
  });
}
