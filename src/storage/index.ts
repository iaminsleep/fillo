export type {
  DocumentStorage,
  FillDraftRecord,
  GeneratedDocumentRecord,
  Snippet,
  VersionPatch,
} from "./DocumentStorage";
export { createDocumentStorage, resetDocumentStorageForTests, storageFor } from "./createDocumentStorage";
export { workspaceFor, WorkspaceService } from "./workspaceService";
export { useStorage, useWorkspace } from "./useStorage";
export { useDocumentPdfUrl, useGeneratedPdfUrl } from "./useDocumentPdfUrl";
export { StorageError, userFacingStorageMessage } from "./errors";
export { newId, nowIso } from "./ids";
