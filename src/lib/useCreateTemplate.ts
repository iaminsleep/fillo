import { useReportError } from "@/sdk/reportError";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { blankPdfFile } from "@/lib/blankPdf";
import { userFacingStorageMessage, useStorage } from "@/storage";
import { useT } from "@/i18n";

export function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

export function useCreateTemplate() {
  const t = useT();
  const navigate = useNavigate();
  const storage = useStorage();
  const reportError = useReportError();
  const [busy, setBusy] = useState(false);

  const create = useCallback(
    async (file: File): Promise<boolean> => {
      if (!isPdfFile(file)) {
        toast.error(t("errors.needPdf"));
        return false;
      }
      setBusy(true);
      try {
        const doc = await storage.createDocumentFromPdf(file);
        const tpl = await storage.createTemplate(doc.id);
        toast.success(t("errors.templateCreated"));
        navigate(`/editor/${tpl.id}`);
        return true;
      } catch (err) {
        toast.error(userFacingStorageMessage(err, t));
        reportError(err);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [navigate, storage],
  );

  const createBlank = useCallback(
    () => create(blankPdfFile(t("newTemplate.blankName"))),
    [create, t],
  );

  return { create, createBlank, busy };
}
