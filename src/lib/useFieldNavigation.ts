import { useCallback, useMemo } from "react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { moveCaretToAdjacentLine } from "@/lib/textareaCaret";
import { useRootNode } from "@/sdk/instance";
import type { TemplateField } from "@/types";

function stepWithinBlock(
  root: Document | ShadowRoot,
  fieldId: string,
  backward: boolean,
): boolean {
  const host = root.querySelector(`[data-fill-field-id="${CSS.escape(fieldId)}"]`);
  const input = host?.querySelector("textarea");
  if (!(input instanceof HTMLTextAreaElement)) return false;
  if (!moveCaretToAdjacentLine(input, backward)) return false;

  input.focus();
  return true;
}

export function useFieldNavigation() {
  const root = useRootNode();
  const pages = useEditorStore((s) => s.pages);
  const currentPage = useEditorStore((s) => s.currentPage);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage);
  const selectField = useEditorStore((s) => s.selectField);
  const requestFocus = useFillStore((s) => s.requestFocus);

  const ordered = useMemo(
    () => pages.flatMap((p) => p.fields.map((f) => ({ id: f.id, page: p.page }))),
    [pages],
  );

  const selectedIdx = useMemo(() => {
    if (!selectedFieldId) return -1;
    return ordered.findIndex((x) => x.id === selectedFieldId);
  }, [ordered, selectedFieldId]);

  const selectedField = useMemo<TemplateField | null>(() => {
    if (!selectedFieldId) return null;
    for (const p of pages) {
      const f = p.fields.find((x) => x.id === selectedFieldId);
      if (f) return f;
    }
    return null;
  }, [pages, selectedFieldId]);

  const goToNeighbor = useCallback(
    (backward: boolean) => {

      if (selectedFieldId && stepWithinBlock(root, selectedFieldId, backward)) return;
      if (ordered.length === 0) return;
      const idx = selectedIdx >= 0 ? selectedIdx : 0;
      const next = ordered[(idx + (backward ? -1 : 1) + ordered.length) % ordered.length];
      if (!next) return;

      if (next.page !== currentPage) setCurrentPage(next.page);
      selectField(next.id);
      requestFocus(next.id);
    },
    [currentPage, ordered, requestFocus, root, selectField, selectedFieldId, selectedIdx, setCurrentPage],
  );

  return {
    ordered,
    selectedIdx,
    selectedField,
    totalFields: ordered.length,
    currentPage,
    goToNeighbor,
  };
}
