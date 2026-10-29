import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDocumentStorage, resetDocumentStorageForTests } from "./createDocumentStorage";
import { getWorkspaceDb, resetWorkspaceDbForTests } from "./indexeddb/db";

vi.mock("./analyzePdf", () => ({
  analyzePdfPages: vi.fn(async () => ({
    page_count: 1,
    pages: [{ page: 1, width: 595, height: 842 }],
  })),
}));

function makePdfFile(name = "blank.pdf"): File {
  const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  return new File([bytes], name, { type: "application/pdf" });
}

describe("IndexedDBDocumentStorage", () => {
  let dbName: string;

  beforeEach(async () => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_test_${Math.random().toString(36).slice(2)}`;
  });

  it("creates, lists, retrieves document with Blob", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    expect(doc.id.startsWith("doc_")).toBe(true);
    expect(doc.page_count).toBe(1);

    const listed = await storage.listDocuments();
    expect(listed).toHaveLength(1);

    const blob = await storage.getDocumentPdfBlob(doc.id);
    expect(blob.size).toBeGreaterThan(0);
    expect((await storage.getDocument(doc.id)).filename).toBe("blank.pdf");
  });

  it("creates template and updates draft", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);
    expect(tpl.current_version).toBe(1);
    expect(tpl.content.pages).toHaveLength(1);

    const pages = structuredClone(tpl.content.pages);
    pages[0].fields.push({
      id: "f1",
      type: "text",
      x: 10,
      y: 10,
      width: 100,
      height: 20,
      style: {
        font_family: "handwriting",
        font_size: 12,
        font_weight: "normal",
        align: "left",
      },
      required: false,
      multiline: false,
    });
    const updated = await storage.updateTemplateDraft(tpl.id, pages);
    expect(updated.content.pages[0].fields).toHaveLength(1);
    expect(updated.draft_has_unversioned_changes).toBe(true);
  });

  it("preserves immutable version snapshots", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);

    const pages = structuredClone(tpl.content.pages);
    pages[0].fields.push({
      id: "f1",
      type: "text",
      x: 1,
      y: 1,
      width: 50,
      height: 12,
      style: {
        font_family: "arial",
        font_size: 12,
        font_weight: "normal",
        align: "left",
      },
      required: false,
      multiline: false,
    });
    await storage.updateTemplateDraft(tpl.id, pages);
    const v2 = await storage.createTemplateVersion(tpl.id);

    const pages2 = structuredClone(v2.content.pages);
    pages2[0].fields.push({
      id: "f2",
      type: "text",
      x: 2,
      y: 2,
      width: 50,
      height: 12,
      style: {
        font_family: "arial",
        font_size: 12,
        font_weight: "normal",
        align: "left",
      },
      required: false,
      multiline: false,
    });
    await storage.updateTemplateDraft(tpl.id, pages2);
    await storage.createTemplateVersion(tpl.id);

    const v1 = await storage.getTemplate(tpl.id, 1);
    expect(v1.content.pages[0].fields).toHaveLength(0);

    const v2reload = await storage.getTemplate(tpl.id, 2);
    expect(v2reload.content.pages[0].fields.map((f) => f.id)).toEqual(["f1"]);
  });

  it("cascades delete document → templates, versions, fills", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);
    await storage.saveFillDraft({
      templateId: tpl.id,
      version: 1,
      values: { f1: "x" },
      fontOverride: "template",
      colorOverride: "template",
      updatedAt: Date.now(),
    });

    await storage.deleteDocument(doc.id);
    expect(await storage.listDocuments()).toHaveLength(0);
    expect(await storage.listTemplates()).toHaveLength(0);
    expect(await storage.getFillDraft(tpl.id)).toBeNull();
  });

  it("saves and retrieves fill drafts and generated blobs", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);

    await storage.saveFillDraft({
      templateId: tpl.id,
      version: 1,
      values: { a: "1" },
      fontOverride: "handwriting",
      colorOverride: "blue",
      updatedAt: 1,
    });
    const draft = await storage.getFillDraft(tpl.id);
    expect(draft?.values.a).toBe("1");

    const genBlob = new Blob([new Uint8Array([1, 2, 3])], { type: "application/pdf" });
    await storage.saveGeneratedDocument(
      {
        id: "rnd_test",
        template_id: tpl.id,
        template_version: 1,
        document_id: doc.id,
        created_at: new Date().toISOString(),
        filename: "out.pdf",
        template_name: "t",
        values: {},
      },
      genBlob,
    );
    const got = await storage.getGeneratedPdfBlob("rnd_test");
    expect(got.size).toBe(3);
  });

  it("keeps the values a document was built from", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);

    await storage.saveGeneratedDocument(
      {
        id: "rnd_values",
        template_id: tpl.id,
        template_version: 1,
        document_id: doc.id,
        created_at: new Date().toISOString(),
        filename: "out.pdf",
        template_name: "t",
        values: { name: "Anna Carter", born: "2019-04-02" },
      },
      new Blob([new Uint8Array([1])], { type: "application/pdf" }),
    );

    const record = (await storage.listGeneratedDocuments()).find((r) => r.id === "rnd_values");
    expect(record?.values).toEqual({ name: "Anna Carter", born: "2019-04-02" });
  });

});

describe("saved phrases", () => {
  let dbName: string;

  beforeEach(() => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_snip_${Math.random().toString(36).slice(2)}`;
  });

  it("Shares snippets across fields", async () => {

    const storage = createDocumentStorage({ dbName });
    await storage.addSnippet("common wording");
    await storage.addSnippet("from another field", "complaints");

    const list = await storage.listSnippets();
    expect(list.map((s) => s.text).sort()).toEqual(["common wording", "from another field"]);
  });

  it("Sorts snippets by usage", async () => {
    const storage = createDocumentStorage({ dbName });
    const rare = await storage.addSnippet("uncommon");
    const common = await storage.addSnippet("frequent");
    await storage.markSnippetUsed(common.id);
    await storage.markSnippetUsed(common.id);

    const list = await storage.listSnippets();
    expect(list[0].text).toBe("frequent");
    expect(list[1].id).toBe(rare.id);
  });

  it("Rejects empty snippets", async () => {
    const storage = createDocumentStorage({ dbName });
    await expect(storage.addSnippet("   ")).rejects.toThrow();
  });

  it("Trims snippet text", async () => {
    const storage = createDocumentStorage({ dbName });
    const saved = await storage.addSnippet("  with spaces  ", "f");
    expect(saved.text).toBe("with spaces");
  });

  it("forgets a deleted phrase", async () => {
    const storage = createDocumentStorage({ dbName });
    const s1 = await storage.addSnippet("will be removed");
    await storage.deleteSnippet(s1.id);
    expect(await storage.listSnippets()).toHaveLength(0);
  });
});

describe("sharing a template as a file", () => {
  let dbName: string;

  beforeEach(() => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_share_${Math.random().toString(36).slice(2)}`;
  });

  async function templateWithAField(storage: ReturnType<typeof createDocumentStorage>) {
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);
    const pages = structuredClone(tpl.content.pages);
    pages[0].fields.push({
      id: "full_name",
      type: "text",
      x: 40,
      y: 100,
      width: 200,
      height: 20,
      style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
      required: false,
      multiline: false,
    });
    await storage.updateTemplateDraft(tpl.id, pages);
    return { doc, tpl };
  }

  it("Imports markup and PDF as a new template", async () => {
    const storage = createDocumentStorage({ dbName });
    const { tpl } = await templateWithAField(storage);

    const imported = await storage.importTemplate(await storage.exportTemplate(tpl.id));

    expect(imported.id).not.toBe(tpl.id);
    expect(imported.content.pages[0].fields.map((f) => f.id)).toEqual(["full_name"]);
    expect(await storage.listTemplates()).toHaveLength(2);
  });

  it("refuses markup with no blank unless one is supplied", async () => {
    const storage = createDocumentStorage({ dbName });
    const { tpl } = await templateWithAField(storage);
    const bare = await storage.exportTemplate(tpl.id, { withPdf: false });

    await expect(storage.importTemplate(bare)).rejects.toThrow();
  });

  it("Imports markup with a supplied PDF", async () => {
    const storage = createDocumentStorage({ dbName });
    const { tpl } = await templateWithAField(storage);
    const bare = await storage.exportTemplate(tpl.id, { withPdf: false });

    const imported = await storage.importTemplate(bare, makePdfFile("custom-form.pdf"));
    expect(imported.content.pages[0].fields.map((f) => f.id)).toEqual(["full_name"]);
  });

  it("keeps the version history", async () => {
    const storage = createDocumentStorage({ dbName });
    const { tpl } = await templateWithAField(storage);
    await storage.createTemplateVersion(tpl.id);
    const before = await storage.listTemplateVersions(tpl.id);

    const imported = await storage.importTemplate(await storage.exportTemplate(tpl.id));
    expect(await storage.listTemplateVersions(imported.id)).toHaveLength(before.length);
  });

  it("keeps versions that can actually be opened", async () => {

    const storage = createDocumentStorage({ dbName });
    const { tpl } = await templateWithAField(storage);
    await storage.createTemplateVersion(tpl.id);

    const imported = await storage.importTemplate(await storage.exportTemplate(tpl.id));
    const versions = await storage.listTemplateVersions(imported.id);
    expect(versions.length).toBeGreaterThan(1);

    for (const version of versions) {
      const opened = await storage.getTemplate(imported.id, version.version);
      expect(opened.content.version).toBe(version.version);
    }

    const newest = versions[0].version;
    const latest = await storage.getTemplate(imported.id, newest);
    expect(latest.content.pages[0].fields.map((f) => f.id)).toEqual(["full_name"]);
  });

  it("rejects a file that is not a template", async () => {
    const storage = createDocumentStorage({ dbName });
    await expect(storage.importTemplate(makePdfFile())).rejects.toThrow();
  });
});
describe("deleting a project", () => {

  let dbName: string;

  beforeEach(() => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_del_${Math.random().toString(36).slice(2)}`;
  });

  async function projectWithEverything() {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);
    await storage.updateTemplateDraft(tpl.id, [
      { page: 1, width: 595, height: 842, fields: [] },
    ]);
    await storage.createTemplateVersion(tpl.id);
    await storage.saveFillDraft({
      templateId: tpl.id,
      version: 1,
      values: { a: "text" },
      fontOverride: "template",
      colorOverride: "template",
      updatedAt: Date.now(),
    });
    await storage.saveGeneratedDocument(
      {
        id: "rnd_1",
        template_id: tpl.id,
        template_version: 1,
        document_id: doc.id,
        created_at: new Date().toISOString(),
        filename: "blank.pdf",
        template_name: "blank.pdf",
        values: {},
      },
      new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "application/pdf" }),
    );
    return { storage, doc, tpl };
  }

  it("takes the template, its versions and its drafts with it", async () => {
    const { storage, doc, tpl } = await projectWithEverything();

    await storage.deleteDocument(doc.id);

    expect(await storage.listTemplates()).toHaveLength(0);
    expect(await storage.listTemplateVersions(tpl.id)).toHaveLength(0);
    expect(await storage.getFillDraft(tpl.id)).toBeNull();
  });

  it("Deletes PDFs generated from the template", async () => {
    const { storage, doc } = await projectWithEverything();

    await storage.deleteDocument(doc.id);

    expect(await storage.listGeneratedDocuments()).toHaveLength(0);
    await expect(storage.getGeneratedPdfBlob("rnd_1")).rejects.toThrow();
  });

  it("takes the PDF itself, not just the record of it", async () => {
    const { storage, doc } = await projectWithEverything();

    await storage.deleteDocument(doc.id);

    expect(await storage.listDocuments()).toHaveLength(0);
    await expect(storage.getDocumentPdfBlob(doc.id)).rejects.toThrow();
    await expect(storage.getDocument(doc.id)).rejects.toThrow();
  });

  it("leaves other projects alone", async () => {
    const { storage, doc } = await projectWithEverything();
    const other = await storage.createDocumentFromPdf(makePdfFile("other.pdf"));
    const otherTpl = await storage.createTemplate(other.id);

    await storage.deleteDocument(doc.id);

    expect((await storage.listTemplates()).map((t) => t.id)).toEqual([otherTpl.id]);
    expect(await storage.getDocumentPdfBlob(other.id)).toBeInstanceOf(Blob);
  });
});

describe("typefaces the operator brings", () => {
  let dbName: string;

  beforeEach(() => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_font_${Math.random().toString(36).slice(2)}`;
  });

  function ttf(name = "My handwriting.ttf"): File {
    return new File([new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x11, 0x22])], name, {
      type: "font/ttf",
    });
  }

  it("keeps the file, not just its name", async () => {
    const storage = createDocumentStorage({ dbName });
    const font = await storage.addCustomFont(ttf());

    const data = await storage.getCustomFontData(font.family);
    expect(new Uint8Array(data)).toEqual(new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x11, 0x22]));
  });

  it("names the family after the record, not the file", async () => {
    const storage = createDocumentStorage({ dbName });
    const a = await storage.addCustomFont(ttf("Signature.ttf"));
    const b = await storage.addCustomFont(ttf("Signature.ttf"));

    expect(a.family).not.toBe(b.family);
    expect(a.name).toBe("Signature");
    expect((await storage.listCustomFonts()).map((f) => f.family).sort()).toEqual(
      [a.family, b.family].sort(),
    );
  });

  it("Rejects empty font files", async () => {
    const storage = createDocumentStorage({ dbName });
    await expect(storage.addCustomFont(new File([], "empty.ttf"))).rejects.toThrow();
  });

  it("forgets one on request", async () => {
    const storage = createDocumentStorage({ dbName });
    const font = await storage.addCustomFont(ttf());

    await storage.deleteCustomFont(font.id);

    expect(await storage.listCustomFonts()).toEqual([]);
    await expect(storage.getCustomFontData(font.family)).rejects.toThrow();
  });
});

describe("taking the whole workspace out and putting it back", () => {
  let dbName: string;

  beforeEach(() => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_zip_${Math.random().toString(36).slice(2)}`;
  });

  async function workspaceWithEverything(storage: ReturnType<typeof createDocumentStorage>) {
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    const tpl = await storage.createTemplate(doc.id);
    await storage.updateTemplateDraft(tpl.id, [{ page: 1, width: 595, height: 842, fields: [] }]);
    await storage.createTemplateVersion(tpl.id);
    await storage.saveFillDraft({
      templateId: tpl.id,
      version: 1,
      values: { a: "text" },
      fontOverride: "template",
      colorOverride: "template",
      updatedAt: Date.now(),
    });
    await storage.saveGeneratedDocument(
      {
        id: "rnd_1",
        template_id: tpl.id,
        template_version: 1,
        document_id: doc.id,
        created_at: new Date().toISOString(),
        filename: "blank.pdf",
        template_name: "blank.pdf",
        values: {},
      },
      new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "application/pdf" }),
    );
    const font = await storage.addCustomFont(
      new File([new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x42])], "Typeface.ttf"),
    );
    const signature = await storage.addSignature(
      new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])], { type: "image/png" }),
      "My signature",
    );
    const snippet = await storage.addSnippet("Difficulty pronouncing sibilants", "conclusion");

    await getWorkspaceDb(dbName).settings.put({ key: "fillo.test", value: "1" });
    return { doc, tpl, font, signature, snippet };
  }

  it("brings back every kind of thing the workspace holds", async () => {
    const source = createDocumentStorage({ dbName });
    const { doc, tpl, font } = await workspaceWithEverything(source);
    const zip = await source.exportWorkspace();
    const versionsBefore = (await source.listTemplateVersions(tpl.id)).length;

    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    const restored = createDocumentStorage({ dbName: `${dbName}_restored` });
    await restored.importWorkspace(zip, "overwrite");

    expect((await restored.listDocuments()).map((d) => d.id)).toEqual([doc.id]);
    expect(await restored.getDocumentPdfBlob(doc.id)).toBeInstanceOf(Blob);
    expect((await restored.listTemplates()).map((t) => t.id)).toEqual([tpl.id]);
    expect(await restored.listTemplateVersions(tpl.id)).toHaveLength(versionsBefore);
    expect(await restored.getFillDraft(tpl.id)).not.toBeNull();
    expect(await restored.listGeneratedDocuments()).toHaveLength(1);

    expect((await restored.listCustomFonts()).map((f) => f.family)).toEqual([font.family]);
    expect(new Uint8Array(await restored.getCustomFontData(font.family))).toEqual(
      new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x42]),
    );

    expect((await restored.listSnippets()).map((s) => s.text)).toEqual([
      "Difficulty pronouncing sibilants",
    ]);
  });

  it("Clears all workspace tables", async () => {
    const source = createDocumentStorage({ dbName });
    await workspaceWithEverything(source);
    const zip = await source.exportWorkspace();

    const db = getWorkspaceDb(dbName);
    const before: Record<string, number> = {};
    for (const table of db.tables) before[table.name] = await table.count();

    for (const [name, count] of Object.entries(before)) {
      expect(count, `table "${name}" is empty, so the round trip proves nothing`).toBeGreaterThan(
        0,
      );
    }

    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    const restoredName = `${dbName}_all`;
    await createDocumentStorage({ dbName: restoredName }).importWorkspace(zip, "overwrite");

    const restoredDb = getWorkspaceDb(restoredName);
    for (const table of restoredDb.tables) {
      expect(await table.count(), `table "${table.name}" did not survive the round trip`).toBe(
        before[table.name],
      );
    }
  });

  it("Rejects missing assets before restoring a backup", async () => {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    zip.file("manifest.json", JSON.stringify({
      format: "fillo-workspace",
      version: 1,
      counts: { documents: 1, templates: 0, versions: 0, fillDrafts: 0, generated: 0, customFonts: 0, signatures: 0, settings: 0, snippets: 0 },
    }));
    zip.file("documents/doc_1.json", JSON.stringify({
      id: "doc_1",
      filename: "blank.pdf",
      page_count: 1,
      pages: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    const storage = createDocumentStorage({ dbName });
    const malformed = await zip.generateAsync({ type: "blob" });
    await expect(storage.importWorkspace(malformed, "overwrite")).rejects.toThrow();
    expect(await storage.listDocuments()).toEqual([]);
  });
});

describe("emptying the workspace", () => {
  let dbName: string;

  beforeEach(() => {
    resetDocumentStorageForTests();
    resetWorkspaceDbForTests();
    dbName = `FilloWorkspaceDB_wipe_${Math.random().toString(36).slice(2)}`;
  });

  it("Clears stored workspace settings", async () => {
    const storage = createDocumentStorage({ dbName });
    const doc = await storage.createDocumentFromPdf(makePdfFile());
    await storage.createTemplate(doc.id);
    await storage.setSetting("backup.lastExportedAt.v1", new Date().toISOString());

    await storage.deleteEverything();

    expect(await storage.listDocuments()).toEqual([]);
    expect(await storage.listTemplates()).toEqual([]);

    expect(await storage.getSetting("backup.lastExportedAt.v1")).toBeNull();

    const db = getWorkspaceDb(dbName);
    for (const table of db.tables) {
      expect(await table.count(), `table "${table.name}" still holds rows`).toBe(0);
    }
  });

  it("keeps the workspace usable afterwards", async () => {
    const storage = createDocumentStorage({ dbName });
    await storage.createDocumentFromPdf(makePdfFile());
    await storage.deleteEverything();

    const doc = await storage.createDocumentFromPdf(makePdfFile());
    expect((await storage.listDocuments()).map((d) => d.id)).toEqual([doc.id]);
  });
});
