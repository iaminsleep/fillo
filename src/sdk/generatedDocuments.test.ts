

import { describe, expect, it, vi } from "vitest";
import type { DocumentStorage, GeneratedDocumentRecord } from "@/storage/DocumentStorage";
import { StorageError } from "@/storage/errors";
import { Fillo } from "./fillo";

function record(id: string, subjects?: Record<string, string>): GeneratedDocumentRecord {
  return {
    id,
    template_id: "tpl_1",
    template_version: 1,
    document_id: "doc_1",
    created_at: "2026-09-25T00:00:00.000Z",
    filename: `${id}.pdf`,
    template_name: "Speech record",
    values: {},
    ...(subjects ? { subjects } : {}),
  };
}

const ARCHIVE = [
  record("rnd_1", { client: "c1" }),
  record("rnd_2", { client: "c2" }),
  record("rnd_3", { client: "c1", school: "s9" }),
  record("rnd_4"),
];

const PDF = new Blob(["%PDF-1.7"], { type: "application/pdf" });

function clientOver(storage: Partial<DocumentStorage>) {
  return new Fillo({
    storage: {
      listGeneratedDocuments: async () => ARCHIVE,
      getGeneratedPdfBlob: async () => PDF,
      removeGeneratedDocument: async () => {},
      ...storage,
    } as unknown as DocumentStorage,
  });
}

const ids = (records: GeneratedDocumentRecord[]) => records.map((r) => r.id);

describe("listing the archive", () => {
  it("Lists documents in storage order", async () => {
    expect(ids(await clientOver({}).listGeneratedDocuments())).toEqual([
      "rnd_1",
      "rnd_2",
      "rnd_3",
      "rnd_4",
    ]);
  });

  it("gives one record's documents when a subject is named", async () => {
    const found = await clientOver({}).listGeneratedDocuments({ subjects: { client: "c1" } });
    expect(ids(found)).toEqual(["rnd_1", "rnd_3"]);
  });

  it("Requires both subject filters to match", async () => {

    const found = await clientOver({}).listGeneratedDocuments({
      subjects: { client: "c1", school: "s9" },
    });
    expect(ids(found)).toEqual(["rnd_3"]);
  });

  it("leaves out a document filed for nobody", async () => {

    const found = await clientOver({}).listGeneratedDocuments({ subjects: { client: "c1" } });
    expect(ids(found)).not.toContain("rnd_4");
  });

  it("Returns no documents for an unmatched subject", async () => {

    const found = await clientOver({}).listGeneratedDocuments({ subjects: { client: "nobody" } });
    expect(found).toEqual([]);
  });
});

describe("one document out of the archive", () => {
  it("Returns the generated PDF", async () => {
    const getGeneratedPdfBlob = vi.fn(async () => PDF);
    const blob = await clientOver({ getGeneratedPdfBlob }).getGeneratedDocumentPdf("rnd_1");
    expect(blob).toBe(PDF);
    expect(getGeneratedPdfBlob).toHaveBeenCalledWith("rnd_1");
  });

  it("Propagates missing document errors", async () => {
    const client = clientOver({
      getGeneratedPdfBlob: async () => {
        throw new StorageError("errors.generatedNotFound", "not_found");
      },
    });
    await expect(client.getGeneratedDocumentPdf("rnd_gone")).rejects.toThrow(StorageError);
  });

  it("Deletes the generated document and PDF", async () => {

    const removeGeneratedDocument = vi.fn(async () => {});
    await clientOver({ removeGeneratedDocument }).deleteGeneratedDocument("rnd_1");
    expect(removeGeneratedDocument).toHaveBeenCalledWith("rnd_1");
  });
});
