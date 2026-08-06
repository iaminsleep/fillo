import { useReportError } from "@/sdk/reportError";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useT } from "@/i18n";
import { useFilloInstance } from "@/sdk/instance";
import { useDocumentPdfUrl, userFacingStorageMessage, useStorage } from "@/storage";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import type { DocumentMeta } from "@/types";

const fieldIds = (pages: { fields: { id: string }[] }[]) =>
  pages.flatMap((p) => p.fields.map((f) => f.id));

export function useTemplateDocument({
  templateId,
  onEmptyTemplate,
  onLoaded,
}: {
  templateId: string | undefined;
  onEmptyTemplate: (documentId: string) => void;
  onLoaded: () => void;
}) {
  const t = useT();
  const instance = useFilloInstance();
  const storage = useStorage();
  const reportError = useReportError();
  const init = useEditorStore((s) => s.init);
  const markSaved = useEditorStore((s) => s.markSaved);
  const pages = useEditorStore((s) => s.pages);
  const currentPage = useEditorStore((s) => s.currentPage);
  const hydrateFill = useFillStore((s) => s.hydrate);

  const [doc, setDoc] = useState<DocumentMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfEpoch, setPdfEpoch] = useState(0);
  const { url: pdfUrl } = useDocumentPdfUrl(doc?.id, pdfEpoch);

  const open = useCallback(
    async (id: string) => {
      const tpl = await storage.getTemplate(id);
      const document = await storage.getDocument(tpl.document_id);
      init({
        templateId: tpl.id,
        documentId: tpl.document_id,
        currentVersion: tpl.current_version,
        pages: tpl.content.pages,
        access: instance.access,
      });
      await hydrateFill(tpl.id, tpl.current_version, fieldIds(tpl.content.pages));
      return { tpl, document };
    },
    [hydrateFill, init, instance.access, storage],
  );

  useEffect(() => {
    if (!templateId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { tpl, document } = await open(templateId);
        if (cancelled) return;
        setDoc(document);
        onLoaded();
        const fieldCount = tpl.content.pages.reduce((sum, p) => sum + p.fields.length, 0);
        if (fieldCount === 0) onEmptyTemplate(document.id);
      } catch (e) {
        if (!cancelled) {
          setError(userFacingStorageMessage(e, t));
          reportError(e);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };

  }, [templateId, open]);

  const refresh = useCallback(async () => {
    if (!templateId) return;
    const { tpl, document } = await open(templateId);
    setDoc(document);
    markSaved(tpl.current_version);
  }, [templateId, open, markSaved]);

  const replaceDocument = useCallback((meta: DocumentMeta) => {
    setDoc(meta);
    setPdfEpoch((n) => n + 1);
  }, []);

  const pageMeta = useMemo(
    () => pages.find((p) => p.page === currentPage) ?? doc?.pages.find((p) => p.page === currentPage),
    [pages, doc, currentPage],
  );

  return { doc, loading, error, pdfUrl, pageMeta, refresh, replaceDocument };
}
