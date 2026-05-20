import type {
  DocumentMeta,
  TemplateDiffResponse,
  TemplateDocument,
  TemplatePage,
  TemplateResponse,
  TemplateSummary,
  TemplateVersionSummary,
} from "@/types";
import { diffTemplates, emptyChangeSummary } from "@/lib/templateDiff";
import type {
  CustomFont,
  DocumentStorage,
  FillDraftRecord,
  GeneratedDocumentRecord,
  Signature,
  Snippet,
  VersionPatch,
} from "./DocumentStorage";
import { mapStorageError, StorageError } from "./errors";
import { newId, nowIso } from "./ids";
import { analyzePdfPages } from "./pdfPages";
import * as transfer from "./indexeddb/transfer";
import type {
  CustomFontRow,
  DocumentRow,
  GeneratedRow,
  SettingRow,
  SignatureRow,
  SnippetRow,
  TemplateRow,
  TemplateVersionRow,
} from "./indexeddb/db";
import { blobKey, type RecordStore } from "./port/RecordStore";

function cloneContent(content: TemplateDocument): TemplateDocument {
  return structuredClone(content);
}

function draftHasUnversionedChanges(tpl: TemplateRow, latestVersionContent: TemplateDocument | null): boolean {
  if (!latestVersionContent) return tpl.draft_content.pages.some((p) => p.fields.length > 0);
  return JSON.stringify(tpl.draft_content.pages) !== JSON.stringify(latestVersionContent.pages);
}

function toTemplateResponse(tpl: TemplateRow, content: TemplateDocument, unversioned: boolean): TemplateResponse {
  return {
    id: tpl.id,
    document_id: tpl.document_id,
    current_version: tpl.current_version,
    draft_saved_at: tpl.draft_saved_at,
    draft_has_unversioned_changes: unversioned,
    created_at: tpl.created_at,
    updated_at: tpl.updated_at,
    content,
  };
}

function toVersionSummary(row: TemplateVersionRow): TemplateVersionSummary {
  return {
    version: row.version,
    created_at: row.created_at,
    name: row.name,
    description: row.description,
    is_checkpoint: row.is_checkpoint,
    changes: row.changes,
  };
}

function metaFromRow(row: DocumentRow): DocumentMeta {
  const { updated_at: _, ...meta } = row;
  return meta;
}

function toPdfBlob(data: ArrayBuffer): Blob {
  return new Blob([data], { type: "application/pdf" });
}

async function fileToArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

function pngSize(data: ArrayBuffer): { width: number; height: number } {
  const bytes = new Uint8Array(data);
  const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || SIGNATURE.some((b, i) => bytes[i] !== b)) {
    return { width: 0, height: 0 };
  }
  const view = new DataView(data);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

async function deleteBlobs(store: RecordStore, keys: string[]): Promise<void> {
  const BATCH = 8;
  for (let i = 0; i < keys.length; i += BATCH) {
    await Promise.all(keys.slice(i, i + BATCH).map((key) => store.deleteBlob(key)));
  }
}

export function versionKey(templateId: string, version: number): string {
  return `${templateId}:${version}`;
}

export class WorkspaceStorage implements DocumentStorage {

  constructor(private readonly store: RecordStore) {}

  async addCustomFont(file: File): Promise<CustomFont> {
    try {
      const data = await fileToArrayBuffer(file);
      if (data.byteLength === 0) throw new StorageError("errors.fontEmpty", "corrupt");
      const id = newId("font");
      const row: CustomFontRow = {
        id,
        family: `custom:${id}`,
        name: file.name.replace(/\.[^.]+$/, "") || "",
        created_at: nowIso(),
      };
      await this.store.putBlob(blobKey("font", id), data);
      await this.store.put("customFonts", row.id, row);
      return row;
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async listCustomFonts(): Promise<CustomFont[]> {
    return this.store.list<CustomFontRow>("customFonts", { orderBy: { field: "created_at" } });
  }

  async getCustomFontData(family: string): Promise<ArrayBuffer> {
    const row = (
      await this.store.list<CustomFontRow>("customFonts", {
        where: { field: "family", value: family },
        limit: 1,
      })
    )[0];
    if (!row) throw new StorageError("errors.fontNotFound", "not_found", { family });
    const data = await this.store.getBlob(blobKey("font", row.id));
    if (!data) throw new StorageError("errors.fontNotFound", "not_found", { family });
    return data;
  }

  async deleteCustomFont(id: string): Promise<void> {
    await this.store.delete("customFonts", id);
    await this.store.deleteBlob(blobKey("font", id));
  }

  async addSnippet(text: string, fieldId?: string): Promise<Snippet> {
    const trimmed = text.trim();
    if (!trimmed) throw new StorageError("errors.snippetEmpty", "corrupt");
    const row: SnippetRow = {
      id: newId("snip"),
      text: trimmed,
      fieldId,
      created_at: nowIso(),
      used: 0,
    };
    await this.store.put("snippets", row.id, row);
    return row;
  }

  async listSnippets(): Promise<Snippet[]> {
    const all = await this.store.list<SnippetRow>("snippets");
    return all.sort((a, b) => b.used - a.used || b.created_at.localeCompare(a.created_at));
  }

  async markSnippetUsed(id: string): Promise<void> {
    const row = await this.store.get<SnippetRow>("snippets", id);
    if (row) await this.store.put("snippets", id, { ...row, used: row.used + 1 });
  }

  async deleteSnippet(id: string): Promise<void> {
    await this.store.delete("snippets", id);
  }

  async getSetting(key: string): Promise<string | null> {
    const row = await this.store.get<SettingRow>("settings", key);
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await this.store.put("settings", key, { key, value });
  }

  async addSignature(png: Blob, name: string): Promise<Signature> {
    try {
      const data = await png.arrayBuffer();
      if (data.byteLength === 0) throw new StorageError("errors.signatureEmpty", "corrupt");
      const { width, height } = pngSize(data);
      const row: SignatureRow = {
        id: newId("sig"),
        name: name.trim() || "",
        width,
        height,
        created_at: nowIso(),
      };
      await this.store.putBlob(blobKey("sig", row.id), data);
      await this.store.put("signatures", row.id, row);
      return row;
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async listSignatures(): Promise<Signature[]> {
    return this.store.list<SignatureRow>("signatures", { orderBy: { field: "created_at" } });
  }

  async getSignatureData(id: string): Promise<ArrayBuffer> {
    const data = await this.store.getBlob(blobKey("sig", id));
    if (!data) throw new StorageError("errors.signatureNotFound", "not_found", { id });
    return data;
  }

  async deleteSignature(id: string): Promise<void> {
    await this.store.delete("signatures", id);
    await this.store.deleteBlob(blobKey("sig", id));
  }

  async createDocumentFromPdf(file: File): Promise<DocumentMeta> {
    try {
      const pdfData = await fileToArrayBuffer(file);
      const analysis = await analyzePdfPages(pdfData);
      const id = newId("doc");
      const now = nowIso();
      const row: DocumentRow = {
        id,
        filename: file.name || "document.pdf",
        page_count: analysis.page_count,
        pages: analysis.pages,
        created_at: now,
        updated_at: now,
      };
      await this.store.putBlob(blobKey("doc", id), pdfData);
      await this.store.put("documents", row.id, row);
      return metaFromRow(row);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async getDocument(id: string): Promise<DocumentMeta> {
    const row = await this.store.get<DocumentRow>("documents", id);
    if (!row) throw new StorageError("errors.documentNotFound", "not_found");
    return metaFromRow(row);
  }

  async getDocumentPdfBlob(id: string): Promise<Blob> {
    const data = await this.store.getBlob(blobKey("doc", id));
    if (!data) throw new StorageError("errors.pdfNotFound", "not_found");
    return toPdfBlob(data);
  }

  async replaceDocumentPdf(id: string, pdf: Blob): Promise<DocumentMeta> {
    try {
      const row = await this.store.get<DocumentRow>("documents", id);
      if (!row) throw new StorageError("errors.documentNotFound", "not_found");
      const pdfData = await pdf.arrayBuffer();

      const analysis = await analyzePdfPages(pdfData);
      const next: DocumentRow = {
        ...row,
        page_count: analysis.page_count,
        pages: analysis.pages,
        updated_at: nowIso(),
      };
      await this.store.putBlob(blobKey("doc", id), pdfData);
      await this.store.put("documents", next.id, next);
      return metaFromRow(next);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async listDocuments(): Promise<DocumentMeta[]> {
    const rows = await this.store.list<DocumentRow>("documents", { orderBy: { field: "updated_at", direction: "desc" } });
    return rows.map(metaFromRow);
  }

  async deleteDocument(id: string): Promise<void> {
    try {
      const templates = await this.store.list<TemplateRow>("templates", {
        where: { field: "document_id", value: id },
      });
      const generated = await this.store.list<GeneratedRow>("generatedDocuments", {
        where: { field: "document_id", value: id },
      });

      await this.store.batch([
        ...templates.flatMap((tpl) => [
          {
            op: "deleteWhere" as const,
            collection: "templateVersions",
            where: { field: "templateId", value: tpl.id },
          },
          { op: "delete" as const, collection: "fillDrafts", id: tpl.id },
          { op: "delete" as const, collection: "templates", id: tpl.id },
        ]),
        {
          op: "deleteWhere" as const,
          collection: "generatedDocuments",
          where: { field: "document_id", value: id },
        },
        { op: "delete" as const, collection: "documents", id },
      ]);

      await deleteBlobs(this.store, [
        ...generated.map((gen) => blobKey("gen", gen.id)),
        blobKey("doc", id),
      ]);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async createTemplate(documentId: string, templateId?: string): Promise<TemplateResponse> {
    const doc = await this.getDocument(documentId);
    const id = templateId ?? newId("tpl");
    const now = nowIso();
    const content: TemplateDocument = {
      schema_version: 1,
      template_id: id,
      version: 1,
      document_id: documentId,
      pages: doc.pages.map((p) => ({
        page: p.page,
        width: p.width,
        height: p.height,
        fields: [],
      })),
    };
    const versionRow: TemplateVersionRow = {
      id: versionKey(id, 1),
      templateId: id,
      version: 1,
      content: cloneContent(content),
      created_at: now,
      name: null,
      description: null,
      is_checkpoint: false,
      changes: emptyChangeSummary(),
    };
    const tpl: TemplateRow = {
      id,
      document_id: documentId,
      current_version: 1,
      draft_content: cloneContent(content),
      draft_saved_at: now,
      created_at: now,
      updated_at: now,
    };
    try {
      await this.store.batch([
        { op: "put", collection: "templates", id: tpl.id, value: tpl },
        { op: "put", collection: "templateVersions", id: versionRow.id, value: versionRow },
      ]);
      return toTemplateResponse(tpl, cloneContent(content), false);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async getTemplate(id: string, version?: number): Promise<TemplateResponse> {
    const tpl = await this.store.get<TemplateRow>("templates", id);
    if (!tpl) throw new StorageError("errors.templateNotFound", "not_found");

    if (version != null) {
      const ver = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, version));
      if (!ver) throw new StorageError("errors.versionNotFound", "not_found");
      return toTemplateResponse(tpl, cloneContent(ver.content), false);
    }

    const latest = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, tpl.current_version));
    const unversioned = draftHasUnversionedChanges(tpl, latest?.content ?? null);
    return toTemplateResponse(tpl, cloneContent(tpl.draft_content), unversioned);
  }

  async listTemplates(): Promise<TemplateSummary[]> {
    const rows = await this.store.list<TemplateRow>("templates", { orderBy: { field: "updated_at", direction: "desc" } });
    return rows.map((t) => ({
      id: t.id,
      document_id: t.document_id,
      current_version: t.current_version,
      created_at: t.created_at,
      updated_at: t.updated_at,
    }));
  }

  async updateTemplateDraft(id: string, pages: TemplatePage[]): Promise<TemplateResponse> {
    const tpl = await this.store.get<TemplateRow>("templates", id);
    if (!tpl) throw new StorageError("errors.templateNotFound", "not_found");
    const now = nowIso();
    tpl.draft_content = {
      ...tpl.draft_content,
      pages: structuredClone(pages),
      version: tpl.current_version,
    };
    tpl.draft_saved_at = now;
    tpl.updated_at = now;
    try {
      await this.store.put("templates", tpl.id, tpl);
      const latest = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, tpl.current_version));
      return toTemplateResponse(
        tpl,
        cloneContent(tpl.draft_content),
        draftHasUnversionedChanges(tpl, latest?.content ?? null),
      );
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async createTemplateVersion(id: string, patch?: VersionPatch): Promise<TemplateResponse> {
    const tpl = await this.store.get<TemplateRow>("templates", id);
    if (!tpl) throw new StorageError("errors.templateNotFound", "not_found");
    const prev = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, tpl.current_version));
    const nextVersion = tpl.current_version + 1;
    const now = nowIso();
    const content = cloneContent({
      ...tpl.draft_content,
      version: nextVersion,
      template_id: id,
    });
    const { changes } = prev
      ? diffTemplates(prev.content, content)
      : { changes: emptyChangeSummary() };

    const versionRow: TemplateVersionRow = {
      id: versionKey(id, nextVersion),
      templateId: id,
      version: nextVersion,
      content,
      created_at: now,
      name: patch?.name ?? null,
      description: patch?.description ?? null,
      is_checkpoint: patch?.is_checkpoint ?? false,
      changes,
    };

    tpl.current_version = nextVersion;
    tpl.draft_content = cloneContent(content);
    tpl.draft_saved_at = now;
    tpl.updated_at = now;

    try {
      await this.store.batch([
        { op: "put", collection: "templates", id: tpl.id, value: tpl },
        { op: "put", collection: "templateVersions", id: versionRow.id, value: versionRow },
      ]);
      return toTemplateResponse(tpl, cloneContent(content), false);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async listTemplateVersions(id: string): Promise<TemplateVersionSummary[]> {
    const rows = await this.store.list<TemplateVersionRow>("templateVersions", { where: { field: "templateId", value: id } });
    return rows.sort((a, b) => b.version - a.version).map(toVersionSummary);
  }

  async patchTemplateVersion(
    id: string,
    version: number,
    patch: VersionPatch,
  ): Promise<TemplateVersionSummary> {
    const row = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, version));
    if (!row) throw new StorageError("errors.versionNotFound", "not_found");
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.description !== undefined) row.description = patch.description;
    if (patch.is_checkpoint !== undefined) row.is_checkpoint = patch.is_checkpoint;
    try {
      await this.store.put("templateVersions", row.id, row);
      return toVersionSummary(row);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async restoreTemplateVersion(
    id: string,
    version: number,
    name: string,
  ): Promise<TemplateResponse> {
    const source = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, version));
    if (!source) throw new StorageError("errors.versionNotFound", "not_found");
    const tpl = await this.store.get<TemplateRow>("templates", id);
    if (!tpl) throw new StorageError("errors.templateNotFound", "not_found");

    tpl.draft_content = cloneContent({
      ...source.content,
      version: tpl.current_version,
      template_id: id,
    });
    tpl.draft_saved_at = nowIso();
    tpl.updated_at = nowIso();
    await this.store.put("templates", tpl.id, tpl);
    return this.createTemplateVersion(id, {

      name,
      description: source.description,
      is_checkpoint: false,
    });
  }

  async duplicateTemplate(
    id: string,
    patch: { version?: number; name?: string | null },
  ): Promise<TemplateResponse> {
    const sourceTpl = await this.store.get<TemplateRow>("templates", id);
    if (!sourceTpl) throw new StorageError("errors.templateNotFound", "not_found");
    const ver = patch.version ?? sourceTpl.current_version;
    const sourceVer = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, ver));
    if (!sourceVer) throw new StorageError("errors.versionNotFound", "not_found");

    const newTplId = newId("tpl");
    const now = nowIso();
    const content = cloneContent({
      ...sourceVer.content,
      template_id: newTplId,
      version: 1,
      document_id: sourceTpl.document_id,
    });

    const tpl: TemplateRow = {
      id: newTplId,
      document_id: sourceTpl.document_id,
      current_version: 1,
      draft_content: cloneContent(content),
      draft_saved_at: now,
      created_at: now,
      updated_at: now,
    };
    const versionRow: TemplateVersionRow = {
      id: versionKey(newTplId, 1),
      templateId: newTplId,
      version: 1,
      content: cloneContent(content),
      created_at: now,
      name: patch.name ?? null,
      description: null,
      is_checkpoint: false,
      changes: emptyChangeSummary(),
    };

    try {
      await this.store.batch([
        { op: "put", collection: "templates", id: tpl.id, value: tpl },
        { op: "put", collection: "templateVersions", id: versionRow.id, value: versionRow },
      ]);
      return toTemplateResponse(tpl, cloneContent(content), false);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async diffTemplateVersions(id: string, a: number, b: number): Promise<TemplateDiffResponse> {
    const va = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, a));
    const vb = await this.store.get<TemplateVersionRow>("templateVersions", versionKey(id, b));
    if (!va || !vb) throw new StorageError("errors.versionNotFound", "not_found");
    const { changes, fields } = diffTemplates(va.content, vb.content);
    return {
      template_id: id,
      base_version: a,
      compare_version: b,
      changes,
      fields,
    };
  }

  async getFillDraft(templateId: string): Promise<FillDraftRecord | null> {
    return (await this.store.get<FillDraftRecord>("fillDrafts", templateId)) ?? null;
  }

  async saveFillDraft(draft: FillDraftRecord): Promise<void> {
    try {
      await this.store.put("fillDrafts", draft.templateId, draft);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async removeFillDraft(templateId: string): Promise<void> {
    await this.store.delete("fillDrafts", templateId);
  }

  async saveGeneratedDocument(record: GeneratedDocumentRecord, pdfBlob: Blob): Promise<void> {
    try {
      await this.store.putBlob(blobKey("gen", record.id), await fileToArrayBuffer(pdfBlob));
      await this.store.put("generatedDocuments", record.id, record);
    } catch (err) {
      throw mapStorageError(err);
    }
  }

  async listGeneratedDocuments(): Promise<GeneratedDocumentRecord[]> {
    return this.store.list<GeneratedRow>("generatedDocuments", {
      orderBy: { field: "created_at", direction: "desc" },
    });
  }

  async getGeneratedPdfBlob(id: string): Promise<Blob> {
    const data = await this.store.getBlob(blobKey("gen", id));
    if (!data) throw new StorageError("errors.generatedNotFound", "not_found");
    return toPdfBlob(data);
  }

  async removeGeneratedDocument(id: string): Promise<void> {
    await this.store.delete("generatedDocuments", id);
    await this.store.deleteBlob(blobKey("gen", id));
  }

  async removeGeneratedForDocument(documentId: string): Promise<void> {
    const doomed = await this.store.list<GeneratedRow>("generatedDocuments", {
      where: { field: "document_id", value: documentId },
    });
    await this.store.batch([
      {
        op: "deleteWhere",
        collection: "generatedDocuments",
        where: { field: "document_id", value: documentId },
      },
    ]);
    await deleteBlobs(this.store, doomed.map((row) => blobKey("gen", row.id)));
  }

  exportTemplate(templateId: string, opts?: { withPdf?: boolean }): Promise<Blob> {
    return transfer.exportTemplate(this.store, templateId, opts);
  }

  importTemplate(file: Blob, pdf?: Blob): Promise<TemplateResponse> {
    return transfer.importTemplate(this.store, (id) => this.getTemplate(id), file, pdf);
  }

  exportWorkspace(): Promise<Blob> {
    return transfer.exportWorkspace(this.store);
  }

  importWorkspace(
    zipBlob: Blob,
    mode: "skip" | "overwrite",
  ): Promise<{ imported: number; skipped: number }> {
    return transfer.importWorkspace(this.store, zipBlob, mode);
  }

  deleteEverything(): Promise<void> {
    return this.store.deleteEverything();
  }

}
