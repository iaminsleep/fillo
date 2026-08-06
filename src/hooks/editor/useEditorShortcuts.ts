import { useEffect } from "react";
import { useIsOurEvent } from "@/sdk/instance";
import { editorShortcut, isTypingTarget } from "@/lib/shortcuts";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";

export function useEditorShortcuts({
  save,
  togglePanel,
}: {
  save: () => Promise<boolean>;
  togglePanel: (which: "pages" | "properties") => void;
}) {
  const isOurEvent = useIsOurEvent();
  const mode = useEditorStore((s) => s.mode);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const deleteFields = useEditorStore((s) => s.deleteFields);
  const duplicateFields = useEditorStore((s) => s.duplicateFields);
  const selectField = useEditorStore((s) => s.selectField);
  const selectFields = useEditorStore((s) => s.selectFields);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const pages = useEditorStore((s) => s.pages);
  const currentPage = useEditorStore((s) => s.currentPage);
  const fillUndo = useFillStore((s) => s.undo);
  const fillRedo = useFillStore((s) => s.redo);
  const removeFillValue = useFillStore((s) => s.removeValue);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField = isTypingTarget(e);
      const shortcut = editorShortcut(e);
      if (shortcut === "save") {
        e.preventDefault();
        void save();
      } else if (shortcut === "redo") {
        e.preventDefault();
        if (mode === "fill") fillRedo();
        else redo();
      } else if (shortcut === "undo") {
        e.preventDefault();
        if (mode === "fill") fillUndo();
        else undo();
      } else if (shortcut === "duplicate") {
        if (inField || mode === "fill") return;
        e.preventDefault();
        duplicateFields(selectedIds);
      } else if (shortcut === "selectAll") {

        if (inField || mode === "fill") return;
        e.preventDefault();
        selectFields((pages.find((p) => p.page === currentPage)?.fields ?? []).map((f) => f.id));
      } else if (e.key === "Delete") {

        if (inField || mode === "fill") return;
        if (selectedIds.length > 0) {
          e.preventDefault();
          deleteFields(selectedIds);
          for (const id of selectedIds) removeFillValue(id);
        }
      } else if (e.key === "Escape") {
        if (!inField) selectField(null);
      } else if ((e.key === "[" || e.key === "]") && !inField && !e.ctrlKey && !e.metaKey) {

        e.preventDefault();
        togglePanel(e.key === "[" ? "pages" : "properties");
      }
    };
    const guarded = (e: KeyboardEvent) => {
      if (isOurEvent(e)) onKey(e);
    };
    window.addEventListener("keydown", guarded);
    return () => window.removeEventListener("keydown", guarded);
  }, [
    save,
    undo,
    redo,
    fillUndo,
    fillRedo,
    mode,
    deleteFields,
    duplicateFields,
    selectedIds,
    selectField,
    selectFields,
    pages,
    currentPage,
    removeFillValue,
    togglePanel,
    isOurEvent,
  ]);
}
