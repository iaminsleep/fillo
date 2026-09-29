import { useCallback } from "react";
import { errorEvent, type FilloErrorEvent } from "./errors";
import { useEmitFilloEvent } from "./events";

type ReportError = (error: unknown, otherwise?: Pick<FilloErrorEvent, "kind" | "code">) => void;

export function useReportError(): ReportError {
  const emit = useEmitFilloEvent();
  return useCallback((error, otherwise) => emit("onError", errorEvent(error, otherwise)), [emit]);
}
