import { useEffect } from "react";
import { useFillStoreApi } from "@/stores/StoreProvider";
import { useReportError } from "./reportError";

export function useDraftFailureReports(): void {
  const reportError = useReportError();
  const fill = useFillStoreApi();

  useEffect(
    () =>
      fill.subscribe((state, previous) => {
        if (state.saveFailed && state.saveFailed !== previous.saveFailed) reportError(state.saveFailed);
      }),
    [fill, reportError],
  );
}
