import { useEffect } from "react";
import { useFilloInstance } from "@/sdk/instance";
import { useEditorStoreApi, useFillStoreApi } from "@/stores/StoreProvider";
import type { EditorState } from "@/stores/editorStore";
import { isRecording, logChange, logEvent } from "./sessionLog";

function fieldNumber(state: EditorState, id: string) {
  const page = state.pages.find((item) => item.page === state.currentPage);
  const index = page?.fields.findIndex((field) => field.id === id) ?? -1;
  return index < 0 ? null : index + 1;
}

export function useEditorLog() {
  const editor = useEditorStoreApi();
  const fill = useFillStoreApi();
  const { embedded } = useFilloInstance();

  useEffect(() => {
    if (embedded) return;
    return fill.subscribe((state, previous) => {
      if (!isRecording() || state.values === previous.values || !state.templateId ||
        state.templateId !== previous.templateId) return;
      const editorState = editor.getState();
      for (const fieldId of new Set([...Object.keys(state.values), ...Object.keys(previous.values)])) {
        if (state.values[fieldId] === previous.values[fieldId]) continue;
        logChange("editor.field_value_changed", fieldId, {
          page: editorState.currentPage,
          field: fieldNumber(editorState, fieldId),
          filled: Boolean(state.values[fieldId]),
        });
      }
    });
  }, [editor, embedded, fill]);

  useEffect(() => {
    if (embedded) return;
    return editor.subscribe((state, previous) => {
      if (!isRecording() || !state.templateId) return;
      if (state.templateId !== previous.templateId) {
        logEvent("editor.open", { page: state.currentPage, pages: state.pages.length, version: state.currentVersion });
        return;
      }
      if (state.mode !== previous.mode) logEvent("editor.mode", { mode: state.mode });
      if (state.tool !== previous.tool) logEvent("editor.tool", { tool: state.tool });
      if (state.currentPage !== previous.currentPage) logEvent("editor.page", { page: state.currentPage });
      if (state.selectedIds !== previous.selectedIds) {
        logEvent("editor.selection", {
          page: state.currentPage,
          fields: state.selectedIds.map((id) => fieldNumber(state, id)).filter(Boolean).join(","),
        });
      }
      if (state.pages !== previous.pages) {
        const current = state.pages.find((page) => page.page === state.currentPage);
        const selected = current?.fields.find((field) => field.id === state.selectedFieldId);
        logChange("editor.layout_changed", String(state.currentPage), {
          page: state.currentPage, pages: state.pages.length, fieldsOnPage: current?.fields.length ?? 0,
          field: selected ? fieldNumber(state, selected.id) : null,
          ...(selected && {
            type: selected.type,
            required: selected.required,
            x: selected.x, y: selected.y, width: selected.width, height: selected.height,
            fontSize: selected.style.font_size,
            alignment: selected.style.align,
            lineHeight: selected.style.line_height ?? null,
          }),
        });
      }
    });
  }, [editor, embedded]);
}
