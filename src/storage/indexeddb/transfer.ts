import { analyzePdfPages } from "../pdfPages";
import { mapStorageError, StorageError } from "../errors";
import { newId, nowIso } from "../ids";
import { jszip } from "./zip";
import { blobKey, type RecordStore } from "../port/RecordStore";
import type {
  CustomFontRow,
  DocumentRow,
  SettingRow,
  SignatureRow,
  SnippetRow,
  TemplateRow,
  TemplateVersionRow,
} from "./db";
import { versionKey } from "../WorkspaceStorage";
import type { FillDraftRecord, GeneratedDocumentRecord } from "../DocumentStorage";
import type { TemplateDocument, TemplateResponse } from "@/types";

function keyOf(collection: string, row: Record<string, unknown>): string {
  if (collection === "settings") return String(row.key);
  if (collection === "fillDrafts") return String(row.templateId);

  if (collection === "templateVersions") {
    return versionKey(String(row.templateId), Number(row.version));
  }
  return String(row.id);
}

function putRow(store: RecordStore, collection: string, row: unknown): Promise<void> {
  return store.put(collection, keyOf(collection, row as Record<string, unknown>), row);
}

async function bytes(store: RecordStore, key: string): Promise<Uint8Array> {
  return new Uint8Array((await store.getBlob(key)) ?? new ArrayBuffer(0));
}

export async function exportTemplate(
  store: RecordStore,
  templateId: string,
  opts?: { withPdf?: boolean },
): Promise<Blob> {
  try {
    const tpl = await store.get<TemplateRow>("templates", templateId);
    if (!tpl) throw new StorageError("errors.templateNotFound", "not_found");
    const doc = await store.get<DocumentRow>("documents", tpl.document_id);
    if (!doc) throw new StorageError("errors.templateBlankNotFound", "not_found");
    const versions = await store.list<TemplateVersionRow>("templateVersions", { where: { field: "templateId", value: templateId } });

    const zip = new (await jszip())();
    zip.file(
      "template.json",
      JSON.stringify(
        {
          format: "fillo-template",
          version: 1,
          exportedAt: nowIso(),
          template: tpl,
          versions,

          pages: doc.pages,
          filename: doc.filename,
        },
        null,
        2,
      ),
    );
    if (opts?.withPdf !== false) {
      zip.file("document.pdf", await bytes(store, blobKey("doc", doc.id)));
    }
    return zip.generateAsync({ type: "blob" });
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function importTemplate(
  store: RecordStore,
  readTemplate: (id: string) => Promise<TemplateResponse>,
  file: Blob,
  pdf?: Blob,
): Promise<TemplateResponse> {
  try {
    const zip = await (await jszip()).loadAsync(file);
    const manifestFile = zip.file("template.json");
    if (!manifestFile) throw new StorageError("errors.notATemplateFile", "corrupt");
    const manifest = JSON.parse(await manifestFile.async("string")) as {
      format?: string;
      template: TemplateRow;
      versions: TemplateVersionRow[];
      pages: DocumentRow["pages"];
      filename: string;
    };
    if (manifest.format !== "fillo-template") {
      throw new StorageError("errors.notATemplateFile", "corrupt");
    }

    const packed = zip.file("document.pdf");
    if (!packed && !pdf) {
      throw new StorageError("errors.templateFileNoBlank", "not_found");
    }
    const pdfData = packed ? await packed.async("arraybuffer") : await pdf!.arrayBuffer();

    const analysis = await analyzePdfPages(pdfData);
    const wanted = manifest.pages;
    const mismatch =
      analysis.pages.length < wanted.length ||
      wanted.some((want, i) => {
        const got = analysis.pages[i];
        return !got || Math.abs(got.width - want.width) > 1 || Math.abs(got.height - want.height) > 1;
      });
    if (mismatch) {
      throw new StorageError(
        "errors.blankDoesNotMatch",
        "corrupt",
        { wanted: wanted.length, got: analysis.pages.length },
      );
    }

    const documentId = newId("doc");
    const newTemplateId = newId("tpl");
    const now = nowIso();

    await store.putBlob(blobKey("doc", documentId), pdfData);
    await putRow(store, "documents", {
      id: documentId,
      filename: pdf && !packed ? "blank.pdf" : manifest.filename || "blank.pdf",
      page_count: analysis.page_count,
      pages: analysis.pages,
      created_at: now,
      updated_at: now,
    });

    const retarget = (content: TemplateDocument): TemplateDocument => ({
      ...content,
      template_id: newTemplateId,
      document_id: documentId,
    });

    await putRow(store, "templates", {
      ...manifest.template,
      id: newTemplateId,
      document_id: documentId,
      draft_content: retarget(manifest.template.draft_content),
      created_at: now,
      updated_at: now,
    });
    for (const version of manifest.versions) {
      await putRow(store, "templateVersions", {
        ...version,
        templateId: newTemplateId,
        content: retarget(version.content),
      });
    }

    return readTemplate(newTemplateId);
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function exportWorkspace(store: RecordStore): Promise<Blob> {
  const zip = new (await jszip())();
  const documents = await store.list<DocumentRow>("documents");
  const templates = await store.list<TemplateRow>("templates");
  const versions = await store.list<TemplateVersionRow>("templateVersions");
  const fills = await store.list<FillDraftRecord>("fillDrafts");
  const generated = await store.list<GeneratedDocumentRecord>("generatedDocuments");
  const fonts = await store.list<CustomFontRow>("customFonts");
  const signatures = await store.list<SignatureRow>("signatures");
  const settings = await store.list<SettingRow>("settings");
  const snippets = await store.list<SnippetRow>("snippets");

  zip.file(
    "manifest.json",
    JSON.stringify(
      {
        format: "fillo-workspace",
        version: 1,
        exportedAt: nowIso(),
        counts: {
          documents: documents.length,
          templates: templates.length,
          versions: versions.length,
          fillDrafts: fills.length,
          generated: generated.length,
          customFonts: fonts.length,
          signatures: signatures.length,
          settings: settings.length,
          snippets: snippets.length,
        },
      },
      null,
      2,
    ),
  );

  for (const doc of documents) {
    zip.file(`documents/${doc.id}.json`, JSON.stringify(doc));
    zip.file(`documents/${doc.id}.pdf`, await bytes(store, blobKey("doc", doc.id)));
  }
  for (const tpl of templates) {
    zip.file(`templates/${tpl.id}.json`, JSON.stringify(tpl));
  }
  for (const ver of versions) {
    zip.file(`versions/${ver.templateId}_v${ver.version}.json`, JSON.stringify(ver));
  }
  for (const fill of fills) {
    zip.file(`fillDrafts/${fill.templateId}.json`, JSON.stringify(fill));
  }
  for (const gen of generated) {
    zip.file(`generated/${gen.id}.json`, JSON.stringify(gen));
    zip.file(`generated/${gen.id}.pdf`, await bytes(store, blobKey("gen", gen.id)));
  }

  for (const font of fonts) {
    zip.file(`customFonts/${font.id}.json`, JSON.stringify(font));
    zip.file(`customFonts/${font.id}.bin`, await bytes(store, blobKey("font", font.id)));
  }

  for (const signature of signatures) {
    zip.file(`signatures/${signature.id}.json`, JSON.stringify(signature));
    zip.file(`signatures/${signature.id}.bin`, await bytes(store, blobKey("sig", signature.id)));
  }
  if (settings.length) {
    zip.file("settings.json", JSON.stringify(settings));
  }
  if (snippets.length) {
    zip.file("snippets.json", JSON.stringify(snippets));
  }

  return zip.generateAsync({ type: "blob" });
}

export async function importWorkspace(
  store: RecordStore,
  zipBlob: Blob,
  mode: "skip" | "overwrite",
): Promise<{ imported: number; skipped: number }> {
  try {
    const zip = await (await jszip()).loadAsync(zipBlob);
    const manifestFile = zip.file("manifest.json");
    if (!manifestFile) throw new StorageError("errors.notATemplateFile", "corrupt");
    const manifest = JSON.parse(await manifestFile.async("string")) as {
      format?: string;
      version?: number;
      counts?: Record<string, number>;
    };
    if (manifest.format !== "fillo-workspace" || manifest.version !== 1) {
      throw new StorageError("errors.notATemplateFile", "corrupt");
    }

    const badPath = Object.keys(zip.files).find(
      (path) => path.startsWith("/") || path.split("/").includes(".."),
    );
    if (badPath) throw new StorageError("errors.notATemplateFile", "corrupt");

    type Operation = {
      collection: string;
      id: string;
      row: unknown;
      blob?: { key: string; data: ArrayBuffer };
    };
    const operations: Operation[] = [];
    const json = async <T>(path: string): Promise<T> => {
      const file = zip.file(path);
      if (!file) throw new StorageError("errors.notATemplateFile", "corrupt");
      const value = JSON.parse(await file.async("string")) as T;
      if (value === null || typeof value !== "object") {
        throw new StorageError("errors.notATemplateFile", "corrupt");
      }
      return value;
    };
    const bytesAt = async (path: string): Promise<ArrayBuffer> => {
      const file = zip.file(path);
      if (!file) throw new StorageError("errors.notATemplateFile", "corrupt");
      return file.async("arraybuffer");
    };
    const add = async (
      collection: string,
      row: unknown,
      blob?: { key: string; path: string },
    ) => {
      operations.push({
        collection,
        id: keyOf(collection, row as Record<string, unknown>),
        row,
        blob: blob ? { key: blob.key, data: await bytesAt(blob.path) } : undefined,
      });
    };

    for (const path of Object.keys(zip.files)) {
      if (path.startsWith("documents/") && path.endsWith(".json")) {
        const meta = await json<DocumentRow>(path);
        await add("documents", meta, { key: blobKey("doc", meta.id), path: `documents/${meta.id}.pdf` });
      }
      if (path.startsWith("templates/") && path.endsWith(".json")) {
        await add("templates", await json<TemplateRow>(path));
      }
      if (path.startsWith("versions/") && path.endsWith(".json")) {
        await add("templateVersions", await json<TemplateVersionRow>(path));
      }
      if (path.startsWith("fillDrafts/") && path.endsWith(".json")) {
        await add("fillDrafts", await json<FillDraftRecord>(path));
      }
      if (path.startsWith("generated/") && path.endsWith(".json")) {
        const meta = await json<GeneratedDocumentRecord>(path);
        await add("generatedDocuments", meta, { key: blobKey("gen", meta.id), path: `generated/${meta.id}.pdf` });
      }
      if (path.startsWith("customFonts/") && path.endsWith(".json")) {
        const meta = await json<CustomFontRow>(path);
        await add("customFonts", meta, { key: blobKey("font", meta.id), path: `customFonts/${meta.id}.bin` });
      }
      if (path.startsWith("signatures/") && path.endsWith(".json")) {
        const meta = await json<SignatureRow>(path);
        await add("signatures", meta, { key: blobKey("sig", meta.id), path: `signatures/${meta.id}.bin` });
      }
    }

    const settingsFile = zip.file("settings.json");
    if (settingsFile) {
      const rows = await json<SettingRow[]>("settings.json");
      if (!Array.isArray(rows)) throw new StorageError("errors.notATemplateFile", "corrupt");
      for (const row of rows) await add("settings", row);
    }
    const snippetsFile = zip.file("snippets.json");
    if (snippetsFile) {
      const rows = await json<SnippetRow[]>("snippets.json");
      if (!Array.isArray(rows)) throw new StorageError("errors.notATemplateFile", "corrupt");
      for (const row of rows) await add("snippets", row);
    }

    const countByCollection: Record<string, number> = {};
    for (const operation of operations) {
      countByCollection[operation.collection] = (countByCollection[operation.collection] ?? 0) + 1;
    }
    for (const [name, expected] of Object.entries(manifest.counts ?? {})) {
      const collection = name === "generated" ? "generatedDocuments" : name === "versions" ? "templateVersions" : name === "fillDrafts" ? "fillDrafts" : name;
      if ((countByCollection[collection] ?? 0) !== expected) {
        throw new StorageError("errors.notATemplateFile", "corrupt");
      }
    }

    let imported = 0;
    let skipped = 0;
    const writes: Operation[] = [];
    for (const operation of operations) {
      const exists = !!(await store.get(operation.collection, operation.id));
      if (exists && mode === "skip") skipped += 1;
      else {
        writes.push(operation);
        imported += 1;
      }
    }

    if (store.batchWithBlobs) {
      await store.batchWithBlobs(
        writes.map((operation) => ({
          collection: operation.collection,
          id: operation.id,
          value: operation.row,
          blob: operation.blob,
        })),
      );
    } else {
      for (const operation of writes) {
        if (operation.blob) await store.putBlob(operation.blob.key, operation.blob.data);
        await putRow(store, operation.collection, operation.row);
      }
    }
    return { imported, skipped };
  } catch (err) {
    throw mapStorageError(err);
  }
}
