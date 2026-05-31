import { useFillo } from "@/sdk/FilloProvider";
import type { DocumentStorage } from "./DocumentStorage";
import { storageFor } from "./createDocumentStorage";
import { workspaceFor, type WorkspaceService } from "./workspaceService";

export function useStorage(): DocumentStorage {
  return storageFor(useFillo().config);
}

export function useWorkspace(): WorkspaceService {
  return workspaceFor(useStorage());
}
