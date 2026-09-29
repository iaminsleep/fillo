import type { BuildDocumentOptions } from "@/lib/buildDocument";
import { setPdfWorkerSource } from "@/lib/pdfWorkerSource";
import type { GeneratedDocumentRecord } from "@/storage/DocumentStorage";
import type { TemplateSummary } from "@/types";
import { checkSetup, type FilloSetupCheck } from "./checkSetup";
import { resolveConfig, type FilloOptions, type ResolvedConfig } from "./config";

const lib = () => import("@/lib/buildDocument");
const storageModule = () => import("@/storage");

export interface RenderDocumentOptions extends BuildDocumentOptions {

  archive?: boolean;

  filename?: string;

  subjects?: Record<string, string>;
  subjectLabels?: Record<string, string>;
}

export interface GeneratedDocumentQuery {

  subjects?: Record<string, string>;
}

export interface FilloClient {

  createTemplateFromPdf(file: File | Blob): Promise<string>;

  renderDocument(options: RenderDocumentOptions): Promise<Blob>;

  listTemplates(): Promise<TemplateSummary[]>;

  listGeneratedDocuments(query?: GeneratedDocumentQuery): Promise<GeneratedDocumentRecord[]>;

  getGeneratedDocumentPdf(id: string): Promise<Blob>;

  deleteGeneratedDocument(id: string): Promise<void>;

  checkSetup(): Promise<FilloSetupCheck[]>;

  readonly renderIsLocal: boolean;
}

export class Fillo implements FilloClient {
  readonly config: ResolvedConfig;
  constructor(options: FilloOptions = {}) {
    this.config = resolveConfig(options);
    if (this.config.pdfWorkerSrc) setPdfWorkerSource(this.config.pdfWorkerSrc);
  }

  get renderIsLocal(): boolean {
    return true;
  }

  async createTemplateFromPdf(file: File | Blob): Promise<string> {
    const storage = (await storageModule()).storageFor(this.config);
    const document = await storage.createDocumentFromPdf(
      file instanceof File ? file : new File([file], "document.pdf", { type: "application/pdf" }),
    );
    const template = await storage.createTemplate(document.id);
    return template.id;
  }

  async renderDocument(options: RenderDocumentOptions): Promise<Blob> {
    const { blob, template } = await (await lib()).buildDocument(this, options);
    if (!options.archive) return blob;

    const { storageFor, newId, nowIso } = await storageModule();
    const storage = storageFor(this.config);
    const document = await storage.getDocument(template.document_id);
    await storage.saveGeneratedDocument(
      {
        id: newId("rnd"),
        template_id: template.id,
        template_version: template.current_version,
        document_id: template.document_id,
        created_at: nowIso(),
        filename: options.filename ?? document.filename,
        template_name: document.filename,
        values: { ...options.values },
        subjects: { ...options.subjects },
        subject_labels: { ...options.subjectLabels },
      },
      blob,
    );
    return blob;
  }

  async listTemplates(): Promise<TemplateSummary[]> {
    return (await storageModule()).storageFor(this.config).listTemplates();
  }

  async listGeneratedDocuments(query: GeneratedDocumentQuery = {}): Promise<GeneratedDocumentRecord[]> {
    const storage = (await storageModule()).storageFor(this.config);

    const all = await storage.listGeneratedDocuments();
    const wanted = Object.entries(query.subjects ?? {});
    if (wanted.length === 0) return all;

    return all.filter((record) =>
      wanted.every(([kind, id]) => record.subjects?.[kind] === id),
    );
  }

  async getGeneratedDocumentPdf(id: string): Promise<Blob> {
    return (await storageModule()).storageFor(this.config).getGeneratedPdfBlob(id);
  }

  async deleteGeneratedDocument(id: string): Promise<void> {
    return (await storageModule()).storageFor(this.config).removeGeneratedDocument(id);
  }

  checkSetup(): Promise<FilloSetupCheck[]> {
    return checkSetup(this);
  }

}

export function createFillo(options?: FilloOptions): FilloClient {
  return new Fillo(options);
}
