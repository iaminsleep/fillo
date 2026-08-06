import { useReportError } from "@/sdk/reportError";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/i18n";
import { useEmitFilloEvent } from "@/sdk/events";
import { userFacingStorageMessage, useStorage } from "@/storage";
import { useEditorStore, useEditorStoreApi, useFillStore } from "@/stores/StoreProvider";

export type SaveState = "idle" | "saving" | "saved" | "error";

const fieldIds = (pages: { fields: { id: string }[] }[]) =>
  pages.flatMap((p) => p.fields.map((f) => f.id));

export function useTemplateSaving(templateId: string | undefined) {
  const t = useT();
  const emitFilloEvent = useEmitFilloEvent();
  const storage = useStorage();
  const reportError = useReportError();
  const markSaved = useEditorStore((s) => s.markSaved);
  const resyncFill = useFillStore((s) => s.resync);
  const storeApi = useEditorStoreApi();
  const [saveState, setSaveState] = useState<SaveState>("idle");

  const save = useCallback(async (): Promise<boolean> => {
    if (!templateId) return false;
    setSaveState("saving");
    try {
      const version = await storeApi.getState().saveDraft();
      const state = storeApi.getState();
      resyncFill(version ?? state.currentVersion, fieldIds(state.pages));
      setSaveState("saved");
      toast.success(t("editor.draftSaved"));
      emitFilloEvent("onTemplateSaved", {
        templateId,
        version: version ?? state.currentVersion,
      });
      return true;
    } catch (e) {
      setSaveState("error");
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
      return false;
    }
  }, [templateId, resyncFill, emitFilloEvent, storeApi, t]);

  const ensureDraftSaved = useCallback(async () => {
    return storeApi.getState().dirty ? save() : true;
  }, [save, storeApi]);

  const createVersion = useCallback(async () => {
    if (!templateId) return;
    if (storeApi.getState().dirty && !(await save())) return;
    setSaveState("saving");
    try {
      const res = await storage.createTemplateVersion(templateId);
      markSaved(res.current_version);
      resyncFill(res.current_version, fieldIds(res.content.pages));
      setSaveState("saved");
      toast.success(t("editor.versionCreated", { version: res.current_version }));
    } catch (e) {
      setSaveState("error");
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    }
  }, [templateId, resyncFill, markSaved, save, storage, storeApi, t]);

  return { saveState, setSaveState, save, ensureDraftSaved, createVersion };
}
