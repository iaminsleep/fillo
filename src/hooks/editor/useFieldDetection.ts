import { useReportError } from "@/sdk/reportError";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/i18n";
import { userFacingMessage } from "@/lib/errorMessage";
import { excludeOverlappingCandidates } from "@/lib/fieldMetrics";
import { useFillo } from "@/sdk/FilloProvider";
import { storageFor } from "@/storage";
import { useEditorStore, useEditorStoreApi } from "@/stores/StoreProvider";

export function useFieldDetection(documentId: string | undefined) {
  const t = useT();
  const fillo = useFillo();
  const reportError = useReportError();
  const setCandidates = useEditorStore((s) => s.setCandidates);
  const storeApi = useEditorStoreApi();
  const [detecting, setDetecting] = useState(false);

  const run = useRef(0);

  const detectFields = useCallback(
    async (overrideId?: string, opts?: { silentEmpty?: boolean }) => {
      const id = overrideId ?? documentId;
      if (!id) return;
      const ticket = ++run.current;
      setDetecting(true);
      try {
        const pdfBlob = await storageFor(fillo.config).getDocumentPdfBlob(id);
        const { detectDocumentFields } = await import("@/lib/pdf/detectDocument");
        const res = await detectDocumentFields(pdfBlob);
        if (ticket !== run.current) return;
        const { kept, skipped } = excludeOverlappingCandidates(
          res.candidates,
          storeApi.getState().pages,
        );
        setCandidates(kept);
        if (kept.length) {
          toast.message(
            skipped
              ? t("editor.suggestedWithSkipped", { count: kept.length, skipped })
              : t("editor.suggested", { count: kept.length }),
          );
        } else if (skipped) {
          toast.message(t("editor.nothingNewSkipped", { skipped }));
        } else if (!opts?.silentEmpty) {
          toast.message(t("editor.nothingFound"));
        }
      } catch (e) {
        if (ticket === run.current) {
          toast.error(userFacingMessage(e, t, "editor.analysisFailed"));
          reportError(e);
        }
      } finally {
        if (ticket === run.current) setDetecting(false);
      }
    },
    [documentId, fillo, setCandidates, storeApi, t],
  );

  return { detecting, detectFields };
}
