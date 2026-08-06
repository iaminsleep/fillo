import { useReportError } from "@/sdk/reportError";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useLocale, useT } from "@/i18n";
import { useRootNode } from "@/sdk/instance";
import { useFillo } from "@/sdk/FilloProvider";
import { buildDocument, MissingRequiredFields } from "@/lib/buildDocument";
import { userFacingMessage } from "@/lib/errorMessage";
import { useGoToField } from "@/lib/goToField";
import { openPendingTab } from "@/lib/newTab";
import { printPdf } from "@/lib/printPdf";
import { useEmitFilloEvent } from "@/sdk/events";
import { newId, nowIso, useStorage } from "@/storage";
import { useFillStore, useFillStoreApi } from "@/stores/StoreProvider";
import type { DocumentMeta } from "@/types";

export interface BuildOptions {
  withPrintAppearance?: boolean;
}

export function usePdfOutput({
  templateId,
  doc,
  ensureDraftSaved,
}: {
  templateId: string | undefined;
  doc: DocumentMeta | null;
  ensureDraftSaved: () => Promise<boolean>;
}) {
  const t = useT();
  const locale = useLocale();
  const rootNode = useRootNode();
  const emitFilloEvent = useEmitFilloEvent();
  const fillo = useFillo();
  const storage = useStorage();
  const reportError = useReportError();
  const fontOverride = useFillStore((s) => s.fontOverride);
  const colorOverride = useFillStore((s) => s.colorOverride);
  const handOverride = useFillStore((s) => s.handOverride);
  const fillStoreApi = useFillStoreApi();
  const goToField = useGoToField();
  const [rendering, setRendering] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const build = useCallback(
    async ({ withPrintAppearance = false }: BuildOptions = {}) => {
    if (!templateId || !doc) return null;
    if (!(await ensureDraftSaved())) return null;
    try {
      const built = await buildDocument(fillo, {
        templateId,
        values: fillStoreApi.getState().values,
        fontFamily:
          !withPrintAppearance || fontOverride === "template" ? undefined : fontOverride,
        color: !withPrintAppearance || colorOverride === "template" ? undefined : colorOverride,
        hand: !withPrintAppearance || handOverride === "template" ? undefined : handOverride,
        language: locale,
      });
      return { filledBlob: built.blob, tpl: built.template };
    } catch (e) {
      if (e instanceof MissingRequiredFields) {

        const first = e.fields[0];
        toast.error(t(e.key, { fields: e.labels.join(", ") }), {
          action: first
            ? { label: t("editor.showField"), onClick: () => goToField(first.id) }
            : undefined,
        });
        return null;
      }
      throw e;
    }
  },
  [
    fillo,
    templateId,
    doc,
    fontOverride,
    colorOverride,
    handOverride,
    locale,
    ensureDraftSaved,
    fillStoreApi,
    goToField,
    t,
  ],
  );

  const renderPdf = useCallback(async (options: BuildOptions = {}): Promise<Blob | null> => {
    if (!templateId || !doc) return null;
    setRendering(true);
    setDownloadUrl(null);
    try {
      const built = await build(options);
      if (!built) return null;
      const { filledBlob, tpl } = built;
      const renderedId = newId("rnd");
      const url = URL.createObjectURL(filledBlob);
      setDownloadUrl(url);

      const { values: current, subjects, subjectLabels } = fillStoreApi.getState();
      const values = { ...current };
      await storage.saveGeneratedDocument(
        {
          id: renderedId,
          template_id: templateId,
          template_version: tpl.current_version,
          document_id: doc.id,
          created_at: nowIso(),
          filename: doc.filename,
          template_name: doc.filename,
          values,
          subjects: { ...subjects },
          subject_labels: { ...subjectLabels },
        },
        filledBlob,
      );
      toast.success(t("editor.pdfReady"), {
        action: {
          label: t("common.download"),
          onClick: () => {

            const a = document.createElement("a");
            a.href = url;
            a.download = doc.filename.endsWith(".pdf") ? doc.filename : `${doc.filename}.pdf`;
            a.click();
          },
        },
      });

      emitFilloEvent("onDocumentRendered", {
        blob: filledBlob,
        subjects: { ...subjects },
        templateId,
        templateVersion: tpl.current_version,
        documentId: doc.id,
        generatedId: renderedId,
        filename: doc.filename,
        values,
      });
      return filledBlob;
    } catch (err) {
      toast.error(userFacingMessage(err, t, "editor.renderFailed"));
      reportError(err);
      return null;
    } finally {
      setRendering(false);
    }
  }, [templateId, doc, build, emitFilloEvent, fillStoreApi, storage, t]);

  const printFilledPdf = useCallback(async (options: BuildOptions = {}) => {
    setRendering(true);
    try {
      const built = await build(options);
      if (!built) return;
      const url = URL.createObjectURL(built.filledBlob);
      if (await printPdf(url, rootNode)) return;
      toast.message(t("print.failedTitle"), {
        action: { label: t("print.failedOpen"), onClick: () => window.open(url, "_blank") },
      });
    } catch (err) {
      toast.error(userFacingMessage(err, t, "editor.renderFailed"));
      reportError(err);
    } finally {
      setRendering(false);
    }
  }, [build, t]);

  const previewPdf = useCallback(async (options: BuildOptions = {}) => {
    const tab = openPendingTab(t("editor.previewTab"));
    setRendering(true);
    try {
      const built = await build(options);
      if (!built) {
        tab.cancel();
        return;
      }
      const url = URL.createObjectURL(built.filledBlob);
      if (!tab.blocked) {
        tab.show(url);
        return;
      }
      toast.message(t("editor.tabBlocked"), {
        action: { label: t("common.open"), onClick: () => window.open(url, "_blank") },
      });
    } catch (err) {
      tab.cancel();
      toast.error(userFacingMessage(err, t, "editor.renderFailed"));
      reportError(err);
    } finally {
      setRendering(false);
    }
  }, [build, t]);

  return { rendering, downloadUrl, renderPdf, printFilledPdf, previewPdf };
}
