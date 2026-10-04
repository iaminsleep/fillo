import { useEffect } from "react";
import { useFillStoreApi } from "@/stores/StoreProvider";
import { useEmitFilloEvent } from "./events";

export function useFieldChangeEvents(): void {
  const emit = useEmitFilloEvent();

  const fill = useFillStoreApi();

  useEffect(() => {
    return fill.subscribe((state, previous) => {
      if (state.values === previous.values) return;
      const templateId = state.templateId;
      if (!templateId) return;
      for (const [fieldId, value] of Object.entries(state.values)) {
        if (previous.values[fieldId] === value) continue;
        emit("onFieldChange", { templateId, fieldId, value });
      }
    });
  }, [emit, fill]);
}
