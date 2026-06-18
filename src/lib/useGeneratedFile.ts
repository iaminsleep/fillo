import { useReportError } from "@/sdk/reportError";
import { useCallback } from "react";
import { toast } from "sonner";
import { userFacingStorageMessage, useWorkspace } from "@/storage";
import { useRootNode } from "@/sdk/instance";
import { printPdf } from "@/lib/printPdf";
import { useT } from "@/i18n";

export function useGeneratedFile() {
  const t = useT();
  const rootNode = useRootNode();
  const workspace = useWorkspace();
  const reportError = useReportError();
  const open = useCallback(async (id: string) => {
    try {
      const url = await workspace.getGeneratedObjectUrl(id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    }
  }, [workspace]);

  const download = useCallback(async (id: string, filename: string) => {
    try {
      const url = await workspace.getGeneratedObjectUrl(id);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
      a.click();
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    }
  }, [workspace]);

  const print = useCallback(async (id: string) => {
    try {
      const url = await workspace.getGeneratedObjectUrl(id);
      if (await printPdf(url, rootNode)) return;
      toast.message(t("print.failedTitle"), {
        action: {
          label: t("print.failedOpen"),
          onClick: () => window.open(url, "_blank", "noopener,noreferrer"),
        },
      });
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    }
  }, [workspace]);

  return { open, download, print };
}
