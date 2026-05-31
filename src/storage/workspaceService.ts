import type { DocumentStorage } from "./DocumentStorage";
import type { Translate } from "@/i18n";
import { userFacingStorageMessage } from "./errors";

const MAX_CACHED_URLS = 12;

export class WorkspaceService {
  private readonly urls = new Map<string, string>();

  constructor(private readonly storage: DocumentStorage) {}

  get storageApi(): DocumentStorage {
    return this.storage;
  }

  async getDocumentObjectUrl(documentId: string): Promise<string> {
    const cached = this.urls.get(`doc:${documentId}`);
    if (cached) return cached;
    const blob = await this.storage.getDocumentPdfBlob(documentId);
    const url = URL.createObjectURL(blob);
    this.remember(`doc:${documentId}`, url);
    return url;
  }

  async getGeneratedObjectUrl(generatedId: string): Promise<string> {
    const cached = this.urls.get(`gen:${generatedId}`);
    if (cached) return cached;
    const blob = await this.storage.getGeneratedPdfBlob(generatedId);
    const url = URL.createObjectURL(blob);
    this.remember(`gen:${generatedId}`, url);
    return url;
  }

  revokeDocumentUrl(documentId: string) {
    this.revoke(`doc:${documentId}`);
  }

  revokeGeneratedUrl(generatedId: string) {
    this.revoke(`gen:${generatedId}`);
  }

  revokeAllUrls() {
    for (const url of this.urls.values()) URL.revokeObjectURL(url);
    this.urls.clear();
  }

  async deleteEverything(): Promise<void> {
    await this.storage.deleteEverything();

    this.revokeAllUrls();
  }

  formatError(err: unknown, t: Translate): string {
    return userFacingStorageMessage(err, t);
  }

  private remember(key: string, url: string): void {
    this.urls.set(key, url);
    while (this.urls.size > MAX_CACHED_URLS) {
      const oldest = this.urls.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.revoke(oldest);
    }
  }

  private revoke(key: string): void {
    const url = this.urls.get(key);
    if (!url) return;
    URL.revokeObjectURL(url);
    this.urls.delete(key);
  }
}

const services = new WeakMap<DocumentStorage, WorkspaceService>();

export function workspaceFor(storage: DocumentStorage): WorkspaceService {
  let service = services.get(storage);
  if (!service) {
    service = new WorkspaceService(storage);
    services.set(storage, service);
  }
  return service;
}
