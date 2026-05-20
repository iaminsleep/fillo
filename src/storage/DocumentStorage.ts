import type {
  DocumentMeta,
  TemplateDiffResponse,
  TemplatePage,
  TemplateResponse,
  TemplateSummary,
  TemplateVersionSummary,
} from "@/types";
import type { Hand, InkColor } from "@/types";

export interface FillDraftRecord {
  templateId: string;
  version: number;
  values: Record<string, string>;
  fontOverride: string;
  colorOverride: InkColor | "template" | string;

  handOverride?: Hand | "template";

  subjects?: Record<string, string>;
  updatedAt: number;
}

export interface GeneratedDocumentRecord {
  id: string;
  template_id: string;
  template_version: number;
  document_id: string;
  created_at: string;
  filename: string;
  template_name: string;

  values: Record<string, string>;

  subjects?: Record<string, string>;

  subject_labels?: Record<string, string>;
}

export interface VersionPatch {
  name?: string | null;
  description?: string | null;
  is_checkpoint?: boolean;
}

export interface Signature {
  id: string;
  name: string;

  width: number;
  height: number;
  created_at: string;
}

export interface CustomFont {
  id: string;

  family: string;
  name: string;
  created_at: string;
}

export interface Snippet {
  id: string;
  text: string;

  fieldId?: string;
  created_at: string;
  used: number;
}

export interface DocumentStorage {

  addSnippet(text: string, fieldId?: string): Promise<Snippet>;

  listSnippets(): Promise<Snippet[]>;
  markSnippetUsed(id: string): Promise<void>;
  deleteSnippet(id: string): Promise<void>;

  addSignature(png: Blob, name: string): Promise<Signature>;
  listSignatures(): Promise<Signature[]>;
  getSignatureData(id: string): Promise<ArrayBuffer>;
  deleteSignature(id: string): Promise<void>;

  addCustomFont(file: File): Promise<CustomFont>;
  listCustomFonts(): Promise<CustomFont[]>;
  getCustomFontData(family: string): Promise<ArrayBuffer>;
  deleteCustomFont(id: string): Promise<void>;

  createDocumentFromPdf(file: File): Promise<DocumentMeta>;
  getDocument(id: string): Promise<DocumentMeta>;
  getDocumentPdfBlob(id: string): Promise<Blob>;
  listDocuments(): Promise<DocumentMeta[]>;

  replaceDocumentPdf(id: string, pdf: Blob): Promise<DocumentMeta>;
  deleteDocument(id: string): Promise<void>;

  createTemplate(documentId: string, templateId?: string): Promise<TemplateResponse>;
  getTemplate(id: string, version?: number): Promise<TemplateResponse>;
  listTemplates(): Promise<TemplateSummary[]>;
  updateTemplateDraft(id: string, pages: TemplatePage[]): Promise<TemplateResponse>;
  createTemplateVersion(id: string, patch?: VersionPatch): Promise<TemplateResponse>;
  listTemplateVersions(id: string): Promise<TemplateVersionSummary[]>;
  patchTemplateVersion(id: string, version: number, patch: VersionPatch): Promise<TemplateVersionSummary>;

  restoreTemplateVersion(id: string, version: number, name: string): Promise<TemplateResponse>;
  duplicateTemplate(id: string, patch: { version?: number; name?: string | null }): Promise<TemplateResponse>;
  diffTemplateVersions(id: string, a: number, b: number): Promise<TemplateDiffResponse>;

  getFillDraft(templateId: string): Promise<FillDraftRecord | null>;
  saveFillDraft(draft: FillDraftRecord): Promise<void>;
  removeFillDraft(templateId: string): Promise<void>;

  saveGeneratedDocument(record: GeneratedDocumentRecord, pdfBlob: Blob): Promise<void>;
  listGeneratedDocuments(): Promise<GeneratedDocumentRecord[]>;
  getGeneratedPdfBlob(id: string): Promise<Blob>;
  removeGeneratedDocument(id: string): Promise<void>;
  removeGeneratedForDocument(documentId: string): Promise<void>;

  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;

  exportTemplate(templateId: string, opts?: { withPdf?: boolean }): Promise<Blob>;

  importTemplate(file: Blob, pdf?: Blob): Promise<TemplateResponse>;

  exportWorkspace(): Promise<Blob>;
  importWorkspace(zipBlob: Blob, mode: "skip" | "overwrite"): Promise<{ imported: number; skipped: number }>;

  deleteEverything(): Promise<void>;
}
