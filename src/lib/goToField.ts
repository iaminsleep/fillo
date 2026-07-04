import { useCallback } from "react";
import { useRootNode } from "@/sdk/instance";
import { revealField } from "@/lib/revealField";
import { useEditorStore, useEditorStoreApi, useFillStore } from "@/stores/StoreProvider";

export function useGoToField(): (fieldId: string, page?: number) => void {
  const root = useRootNode();
  const editorStoreApi = useEditorStoreApi();
  const selectField = useEditorStore((s) => s.selectField);
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage);
  const requestFocus = useFillStore((s) => s.requestFocus);

  return useCallback(
    (fieldId: string, page?: number) => {
      const state = editorStoreApi.getState();
      const on = page ?? state.pages.find((p) => p.fields.some((f) => f.id === fieldId))?.page;
      if (on !== undefined && on !== state.currentPage) setCurrentPage(on);
      selectField(fieldId);
      if (state.mode === "fill") requestFocus(fieldId);

      requestAnimationFrame(() => revealField(root, fieldId));
    },
    [editorStoreApi, requestFocus, root, selectField, setCurrentPage],
  );
}
