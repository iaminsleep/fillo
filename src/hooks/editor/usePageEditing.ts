import { useReportError } from "@/sdk/reportError";
import { useCallback } from "react";
import { toast } from "sonner";
import { browserComputeFor } from "@/lib/operations/browserCompute";
import { useT } from "@/i18n";
import { userFacingMessage } from "@/lib/errorMessage";
import {
  candidatesAfterDuplicate,
  candidatesAfterRemoval,
  candidatesAfterReorder,
  candidatesAfterRotation,
  keepAfterDuplicate,
  keepAfterRemoval,
  orderAfterMove,
  pageAfterRemoval,
  pagesAfterDuplicate,
  pagesAfterRemoval,
  pagesAfterReorder,
  pagesAfterRotation,
} from "@/lib/pageEdits";
import { useFillo } from "@/sdk/FilloProvider";
import { storageFor, userFacingStorageMessage, workspaceFor } from "@/storage";
import { useEditorStore, useEditorStoreApi } from "@/stores/StoreProvider";
import type { DocumentMeta, FieldCandidate, TemplatePage } from "@/types";

interface Template {
  pages: TemplatePage[];
  candidates: FieldCandidate[];
  currentPage: number;
}

interface PageEdit {
  keep: number[];
  rotate?: number[];
  done: string;

  next: (before: { pages: TemplatePage[]; candidates: FieldCandidate[] }) => Template;
}

export function usePageEditing({
  doc,
  templateId,
  onDocumentReplaced,
}: {
  doc: DocumentMeta | null;
  templateId: string | undefined;
  onDocumentReplaced: (meta: DocumentMeta) => void;
}) {
  const t = useT();
  const fillo = useFillo();
  const reportError = useReportError();
  const currentVersion = useEditorStore((s) => s.currentVersion);
  const applyDocumentPageEdit = useEditorStore((s) => s.applyDocumentPageEdit);
  const storeApi = useEditorStoreApi();
  const canEditPages = currentVersion <= 1;

  const editPages = useCallback(
    async (edit: PageEdit) => {
      if (!doc || !templateId) return;
      if (!canEditPages) {
        toast.error(t("editor.pagesLockedAfterVersion"));
        return;
      }

      const storage = storageFor(fillo.config);
      const state = storeApi.getState();
      const previous = {
        pdf: await storage.getDocumentPdfBlob(doc.id),
        pages: state.pages,
        candidates: state.candidates,
        currentPage: state.currentPage,
      };

      const write = async (pdf: Blob, template: Template) => {
        const meta = await storage.replaceDocumentPdf(doc.id, pdf);
        applyDocumentPageEdit(template);
        await storage.updateTemplateDraft(templateId, template.pages);
        workspaceFor(storage).revokeDocumentUrl(doc.id);
        onDocumentReplaced(meta);
      };

      try {
        const edited = await browserComputeFor(fillo).selectPages({
          pdfBlob: previous.pdf,
          keep: edit.keep,
          rotate: edit.rotate,
        });
        await write(edited, edit.next({ pages: previous.pages, candidates: previous.candidates }));

        toast.success(edit.done, {
          action: {
            label: t("editor.undo"),
            onClick: () => {
              void (async () => {
                try {
                  await write(previous.pdf, previous);
                } catch (err) {
                  toast.error(userFacingStorageMessage(err, t));
                  reportError(err);
                }
              })();
            },
          },
        });
      } catch (err) {
        toast.error(userFacingMessage(err, t, "editor.pageChangeFailed"));
        reportError(err);
      }
    },
    [doc, fillo, templateId, canEditPages, applyDocumentPageEdit, onDocumentReplaced, storeApi, t],
  );

  const deletePage = useCallback(
    async (page: number) => {
      if (!doc) return;
      if (doc.page_count <= 1) {
        toast.error(t("editor.lastPage"));
        return;
      }
      await editPages({
        keep: keepAfterRemoval(doc.page_count, page),
        done: t("editor.pageDeleted", { page }),
        next: ({ pages, candidates }) => ({
          pages: pagesAfterRemoval(pages, page),
          candidates: candidatesAfterRemoval(candidates, page),
          currentPage: pageAfterRemoval(storeApi.getState().currentPage, page, doc.page_count),
        }),
      });
    },
    [doc, editPages, storeApi, t],
  );

  const movePage = useCallback(
    async (from: number, to: number) => {
      if (!doc || from === to) return;
      const order = orderAfterMove(doc.page_count, from, to);
      await editPages({
        keep: order,
        done: t("editor.pageMoved", { from }),
        next: ({ pages, candidates }) => ({
          pages: pagesAfterReorder(pages, order),
          candidates: candidatesAfterReorder(candidates, order),

          currentPage: order.indexOf(from) + 1,
        }),
      });
    },
    [doc, editPages, t],
  );

  const duplicatePage = useCallback(
    async (page: number) => {
      if (!doc) return;
      await editPages({
        keep: keepAfterDuplicate(doc.page_count, page),
        done: t("editor.pageDuplicated", { page }),
        next: ({ pages, candidates }) => ({
          pages: pagesAfterDuplicate(pages, page),
          candidates: candidatesAfterDuplicate(candidates, page),
          currentPage: page + 1,
        }),
      });
    },
    [doc, editPages, t],
  );

  const rotatePage = useCallback(
    async (page: number, degrees: number) => {
      if (!doc) return;
      const size = storeApi.getState().pages.find((p) => p.page === page);
      await editPages({
        keep: Array.from({ length: doc.page_count }, (_, i) => i + 1),
        rotate: Array.from({ length: doc.page_count }, (_, i) => (i + 1 === page ? degrees : 0)),
        done: t("editor.pageRotated", { page }),
        next: ({ pages, candidates }) => ({
          pages: pagesAfterRotation(pages, page, degrees),
          candidates: candidatesAfterRotation(
            candidates,
            page,
            degrees,
            size?.width ?? 0,
            size?.height ?? 0,
          ),
          currentPage: page,
        }),
      });
    },
    [doc, editPages, storeApi, t],
  );

  return { canEditPages, deletePage, movePage, duplicatePage, rotatePage };
}
