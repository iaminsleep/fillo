import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { DocumentStorage } from "@/storage/DocumentStorage";
import { StorageError } from "@/storage/errors";
import { EditorStoresProvider, useFillStoreApi } from "@/stores/StoreProvider";
import { FilloEventsProvider, type FilloEvents } from "./events";
import { createFillo } from "./fillo";
import { FilloProvider } from "./FilloProvider";
import { useDraftFailureReports } from "./useDraftFailureReports";

describe("Draft save failures", () => {
  it("reaches the host's onError with the store's code", async () => {
    const storage = {
      saveFillDraft: async () => {
        throw new StorageError("errors.unavailable", "unreachable");
      },
    } as unknown as DocumentStorage;
    const onError = vi.fn();
    const events = { current: { onError } as FilloEvents };
    const client = createFillo({ storage });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <FilloProvider client={client}>
        <FilloEventsProvider value={events}>
          <EditorStoresProvider>{children}</EditorStoresProvider>
        </FilloEventsProvider>
      </FilloProvider>
    );

    const { result } = renderHook(
      () => {
        useDraftFailureReports();
        return useFillStoreApi();
      },
      { wrapper },
    );
    result.current.setState({ templateId: "tpl_1", version: 1 });
    result.current.getState().setColorOverride("blue");

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0]).toMatchObject({ kind: "storage", code: "storage.unavailable" });
  });
});
