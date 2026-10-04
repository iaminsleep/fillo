import { useCallback } from "react";
import { useEditorStoreApi, useFillStoreApi } from "@/stores/StoreProvider";
import { planSubjectSwitch } from "./contextValues";
import { useContextSchema } from "./useHostContext";

export function useSubjectSwitch(): (kind: string, id: string, label?: string | null) => void {
  const editorStoreApi = useEditorStoreApi();
  const fillStoreApi = useFillStoreApi();
  const { schema } = useContextSchema();

  return useCallback(
    (kind: string, id: string, label: string | null = null) => {
      const fill = fillStoreApi.getState();
      const plan = planSubjectSwitch(
        editorStoreApi.getState().pages,
        kind,
        schema,
        fill.values,
        fill.contextFilled,
      );
      fill.switchSubject(kind, id, label, plan);
    },
    [editorStoreApi, fillStoreApi, schema],
  );
}
