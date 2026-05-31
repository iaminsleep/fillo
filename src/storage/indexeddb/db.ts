import Dexie, { type EntityTable } from "dexie";
import type { DocumentMeta, PageInfo, TemplateDocument } from "@/types";
import type { ChangeSummary } from "@/types";
import type { FillDraftRecord, GeneratedDocumentRecord } from "../DocumentStorage";

export interface DocumentRow extends DocumentMeta {
  updated_at: string;
}

export interface TemplateRow {
  id: string;
  document_id: string;
  current_version: number;
  draft_content: TemplateDocument;
  draft_saved_at: string;
  created_at: string;
  updated_at: string;
}

export interface TemplateVersionRow {

  id: string;
  templateId: string;
  version: number;
  content: TemplateDocument;
  created_at: string;
  name: string | null;
  description: string | null;
  is_checkpoint: boolean;
  changes: ChangeSummary;
}

export type GeneratedRow = GeneratedDocumentRecord;

export interface SettingRow {
  key: string;
  value: string;
}

export interface CustomFontRow {
  id: string;
  family: string;
  name: string;
  created_at: string;
}

export interface SignatureRow {
  id: string;
  name: string;
  width: number;
  height: number;
  created_at: string;
}

export interface SnippetRow {
  id: string;
  text: string;

  fieldId?: string;
  created_at: string;

  used: number;
}

export interface BlobRow {
  key: string;
  data: ArrayBuffer;
}

export class FilloWorkspaceDB extends Dexie {
  documents!: EntityTable<DocumentRow, "id">;
  templates!: EntityTable<TemplateRow, "id">;

  templateVersions!: EntityTable<TemplateVersionRow, "id">;
  fillDrafts!: EntityTable<FillDraftRecord, "templateId">;
  generatedDocuments!: EntityTable<GeneratedRow, "id">;
  settings!: EntityTable<SettingRow, "key">;
  customFonts!: EntityTable<CustomFontRow, "id">;
  signatures!: EntityTable<SignatureRow, "id">;
  snippets!: EntityTable<SnippetRow, "id">;
  blobs!: EntityTable<BlobRow, "key">;

  constructor(name = "FilloWorkspaceDB") {
    super(name);

    this.version(1).stores({
      documents: "id, updated_at, created_at",
      templates: "id, document_id, updated_at",
      templateVersions: "id, templateId, version, created_at",
      fillDrafts: "templateId, updatedAt",
      generatedDocuments: "id, template_id, document_id, created_at",
      settings: "key",
      customFonts: "id, family, created_at",
      signatures: "id, created_at",
      snippets: "id, fieldId, used, created_at",
      blobs: "key",
    });
  }
}

let dbSingleton: FilloWorkspaceDB | null = null;

export function getWorkspaceDb(name?: string): FilloWorkspaceDB {
  if (name) return new FilloWorkspaceDB(name);
  if (!dbSingleton) dbSingleton = new FilloWorkspaceDB();
  return dbSingleton;
}

export function resetWorkspaceDbForTests() {
  dbSingleton = null;
}

export type { PageInfo };
