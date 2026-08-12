import { useEditorLog } from "@/diagnostics/useEditorLog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useEditorStore, useEditorStoreApi, useFillStore, useFillStoreApi } from "@/stores/StoreProvider";
import { useFilloInstance } from "@/sdk/instance";
import { useContextAutofill } from "@/sdk/useContextAutofill";
import { useHostSubjects } from "@/sdk/useHostSubjects";
import { useSubjectSwitch } from "@/sdk/useSubjectSwitch";
import { useFieldChangeEvents } from "@/sdk/useFieldChangeEvents";
import { useDraftFailureReports } from "@/sdk/useDraftFailureReports";
import { registerEditorController } from "@/sdk/controller";
import { useT } from "@/i18n";
import { usePageText } from "@/lib/usePageText";
import { ensureCustomFontLoaded } from "@/lib/customFonts";
import { useStorage } from "@/storage";
import { isFieldFilled } from "@/lib/fillPreview";
import { EditorBoxProvider, useEditorLayout } from "@/hooks/useEditorLayout";
import { useElementSize } from "@/hooks/useElementSize";
import { useEditorPanels } from "@/hooks/editor/useEditorPanels";
import { useEditorShortcuts } from "@/hooks/editor/useEditorShortcuts";
import { useFieldDetection } from "@/hooks/editor/useFieldDetection";
import { usePageEditing } from "@/hooks/editor/usePageEditing";
import { usePdfOutput } from "@/hooks/editor/usePdfOutput";
import { useTemplateDocument } from "@/hooks/editor/useTemplateDocument";
import { useTemplateSaving } from "@/hooks/editor/useTemplateSaving";
import { BackButton } from "@/components/layout/BackButton";
import { EditorHeader, EditorTools, ViewCapsule } from "@/components/editor/EditorHeader";
import { EditorDockBar } from "@/components/editor/EditorDockBar";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { readableScale } from "@/lib/readableZoom";
import { useFieldNavigation } from "@/lib/useFieldNavigation";
import { FillContextBar } from "@/components/editor/FillContextBar";
import { PanelDock } from "@/components/editor/PanelDock";
import { PanelToggle } from "@/components/editor/PanelToggle";
import { FieldOverlay } from "@/components/editor/FieldOverlay";
import { FieldProperties } from "@/components/editor/FieldProperties";
import { FieldSidebar } from "@/components/editor/FieldSidebar";
import { VersionCenterPanel } from "@/components/editor/VersionCenterPanel";
import { FillNavigatorOverlay } from "@/components/editor/FillNavigatorOverlay";
import { PrintSetupDialog } from "@/components/editor/PrintSetupDialog";
import { SubjectSwitchDialog } from "@/components/editor/SubjectSwitchDialog";
import { PdfViewer, type ZoomMode } from "@/components/viewer/PdfViewer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { FillSpeechProvider } from "@/features/speech/hooks/FillSpeechContext";
import { SpeechDebugPanel } from "@/features/speech/components/SpeechDebugPanel";
import { cn } from "@/lib/utils";
import type { TemplateField } from "@/types";

export function EditorPage() {
  const boxRef = useRef<HTMLDivElement>(null);
  const box = useElementSize(boxRef);

  return (
    <div ref={boxRef} className="flex h-full flex-col overflow-hidden bg-background">
      <EditorBoxProvider size={box}>
        <EditorScreen />
      </EditorBoxProvider>
    </div>
  );
}

function EditorScreen() {
  useEditorLog();
  const t = useT();
  const { templateId } = useParams<{ templateId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { size, portrait, docked, touch, measured } = useEditorLayout();
  const keyboardInset = useKeyboardInset();

  const panels = useEditorPanels();
  const { panel, setPanel, openPanels, togglePanel, zoomMode, setZoomMode, scalePct, setScalePct, nudgeZoom } = panels;

  const [versionCenterOpen, setVersionCenterOpen] = useState(false);
  const [printSetupOpen, setPrintSetupOpen] = useState(false);
  const [confirmFirstVersion, setConfirmFirstVersion] = useState(false);

  const pages = useEditorStore((s) => s.pages);
  const currentPage = useEditorStore((s) => s.currentPage);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const selectField = useEditorStore((s) => s.selectField);
  const mode = useEditorStore((s) => s.mode);

  const { selectedField } = useFieldNavigation();
  const zoomField = touch && mode === "fill" && selectedField ? `${templateId}/${selectedField.id}` : undefined;
  const manualZoomField = useRef<string>();
  const setManualZoom = useCallback((value: ZoomMode) => {
    manualZoomField.current = zoomField;
    setZoomMode(value);
  }, [zoomField, setZoomMode]);

  useEffect(() => {
    if (manualZoomField.current === zoomField) return;
    manualZoomField.current = undefined;
    if (!zoomField || !selectedField) return;
    const wanted = readableScale(selectedField, scalePct / 100);
    if (wanted === null) return;
    setZoomMode(Math.round(wanted * 100));
  }, [zoomField, selectedField, scalePct, setZoomMode]);
  const setMode = useEditorStore((s) => s.setMode);
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const currentVersion = useEditorStore((s) => s.currentVersion);
  const clearFillValues = useFillStore((s) => s.clearValues);
  const requestFocus = useFillStore((s) => s.requestFocus);
  const editorStoreApi = useEditorStoreApi();
  const fillStoreApi = useFillStoreApi();

  useHostSubjects();
  useContextAutofill();
  const switchSubject = useSubjectSwitch();
  useFieldChangeEvents();
  useDraftFailureReports();
  const instance = useFilloInstance();

  const { saveState, setSaveState, save, ensureDraftSaved, createVersion } =
    useTemplateSaving(templateId);

  const detection = useFieldDetection(undefined);
  const { doc, loading, error, pdfUrl, pageMeta, refresh, replaceDocument } = useTemplateDocument({
    templateId,
    onLoaded: () => setSaveState("saved"),
    onEmptyTemplate: (documentId) => void detection.detectFields(documentId, { silentEmpty: true }),
  });
  const { detecting } = detection;
  const detectFields = useCallback(
    (documentId?: string, opts?: { silentEmpty?: boolean }) =>
      detection.detectFields(documentId ?? doc?.id, opts),
    [detection, doc?.id],
  );

  const { canEditPages, deletePage, movePage, duplicatePage, rotatePage } = usePageEditing({
    doc,
    templateId,
    onDocumentReplaced: replaceDocument,
  });

  const { rendering, downloadUrl, renderPdf, printFilledPdf, previewPdf } = usePdfOutput({
    templateId,
    doc,
    ensureDraftSaved,
  });

  const printedText = usePageText(pdfUrl ?? "", currentPage);
  const allFields: TemplateField[] = useMemo(() => pages.flatMap((p) => p.fields), [pages]);

  const filledCount = useFillStore(
    (s) => allFields.filter((f) => isFieldFilled(f, s.values[f.id])).length,
  );

  useEffect(() => {
    const flush = () => void fillStoreApi.getState().persist();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [fillStoreApi]);

  const storage = useStorage();
  const families = [...new Set(allFields.map((f) => f.style.font_family))].sort().join(" ");
  useEffect(() => {
    for (const family of families.split(" ")) {
      if (family) void ensureCustomFontLoaded(storage, family);
    }
  }, [families, storage]);

  const initialFillHandled = useRef<string>();
  const enterFill = useCallback(() => {
    if (!templateId) return;
    const state = editorStoreApi.getState();
    if (state.pages.every((p) => p.fields.length === 0)) {
      toast.message(t("editor.markUpFirst"));
      return;
    }
    initialFillHandled.current = templateId;
    const held = state.selectedFieldId;
    setMode("fill");
    setSearchParams({ mode: "fill" }, { replace: true });
    void ensureDraftSaved();

    const here = editorStoreApi.getState().currentPage;
    const fields = editorStoreApi.getState().pages.find((p) => p.page === here)?.fields ?? [];
    const values = fillStoreApi.getState().values;
    const start =
      fields.find((f) => f.id === held) ??
      fields.find((f) => !isFieldFilled(f, values[f.id])) ??
      fields[0];
    if (start) {
      selectField(start.id);
      requestFocus(start.id);
    }
  }, [templateId, ensureDraftSaved, setMode, selectField, requestFocus, setSearchParams, editorStoreApi, fillStoreApi, t]);

  const exitFill = useCallback(() => {
    fillStoreApi.getState().persist();
    setMode("design");
    setTool("select");
    setSearchParams({}, { replace: true });
  }, [setMode, setTool, setSearchParams, fillStoreApi]);

  useEffect(() => {
    if (!templateId || !measured || loading || mode === "fill" || initialFillHandled.current === templateId) return;
    if (pages.every((p) => p.fields.length === 0)) return;
    if (searchParams.get("mode") !== "fill" && docked) return;
    void enterFill();
  }, [templateId, loading, mode, pages, searchParams, enterFill, docked, measured]);

  useEffect(() => {
    return registerEditorController(instance.controller, {
      save,

      render: () => renderPdf(),
      values: () => ({ ...fillStoreApi.getState().values }),
      setValues: (values) => {
        const store = fillStoreApi.getState();
        store.pushHistory();
        for (const [fieldId, value] of Object.entries(values)) {
          store.setValue(fieldId, value, { skipHistory: true });
        }
      },
      subjects: () => ({ ...fillStoreApi.getState().subjects }),

      setSubjects: (subjects) => {
        for (const [kind, id] of Object.entries(subjects)) switchSubject(kind, id);
      },
    });
  }, [save, renderPdf, instance, fillStoreApi, switchSubject]);

  useEditorShortcuts({ save, togglePanel });

  const pageActions = useMemo(
    () =>
      canEditPages
        ? {
            onDelete: (page: number) => void deletePage(page),
            onDuplicate: (page: number) => void duplicatePage(page),
            onRotate: (page: number, degrees: number) => void rotatePage(page, degrees),
            onMove: (from: number, to: number) => void movePage(from, to),
          }
        : undefined,
    [canEditPages, deletePage, duplicatePage, rotatePage, movePage],
  );

  const refreshFromServer = refresh;

  if (loading) {
    return (
      <>
        <div className="flex h-12 items-center gap-3 border-b border-border px-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="ml-auto h-8 w-24" />
        </div>

        <div
          className={cn(
            "grid min-h-0 flex-1",
            docked ? "grid-cols-[13rem_1fr_18rem]" : "grid-cols-1",
          )}
        >
          {docked && <Skeleton className="h-full rounded-none" />}
          <div className="bg-canvas" />
          {docked && <Skeleton className="h-full rounded-none" />}
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        <div className="flex h-12 items-center border-b border-border px-2">
          <BackButton fallback="/templates" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-body text-destructive" role="alert">
            {error}
          </p>
          <Button asChild variant="outline">
            <Link to="/templates">{t("documents.toTemplates")}</Link>
          </Button>
        </div>
      </>
    );
  }

  if (!doc || !pageMeta || !templateId) return null;

  const pageFields = pages.find((p) => p.page === currentPage)?.fields ?? [];
  const closePanel = () => setPanel(null);

  return (
    <>
      <EditorHeader
        tools={docked}
        compactActions={!docked}
        filename={doc.filename}
        fieldCount={allFields.length}
        filledCount={filledCount}
        saving={saveState === "saving"}
        detecting={detecting}
        rendering={rendering}
        downloadUrl={downloadUrl}
        onOpenVersions={() => setVersionCenterOpen(true)}
        onDetect={() => void detectFields()}
        onSave={() => void save()}
        onCreateVersion={() => {

          if (canEditPages) setConfirmFirstVersion(true);
          else void createVersion();
        }}
        onEnterFill={() => void enterFill()}
        onExitFill={exitFill}
        onClearFill={() => {
          clearFillValues(allFields.map((f) => f.id));
          toast.message(t("editor.draftCleared"));
        }}
        onPreview={() => void previewPdf()}
        onPrint={() => void printFilledPdf()}
        onBuild={() => setPrintSetupOpen(true)}
      />

      <FillSpeechProvider>

      <div
        className="stage relative flex min-h-0 flex-1"
      >
        {docked && openPanels.pages && (
          <FieldSidebar
            pdfUrl={pdfUrl ?? ""}
            pageActions={pageActions}
            onCollapse={() => togglePanel("pages")}
          />
        )}

        <div className="relative flex min-w-0 flex-1 flex-col">
          <PdfViewer
            className="min-h-0 min-w-0 flex-1"
            url={pdfUrl ?? ""}
            page={currentPage}
            pageWidthPts={pageMeta.width}
            pageHeightPts={pageMeta.height}
            zoomMode={zoomMode}
            frame={docked ? "roomy" : size === "mobile" ? "tight" : "snug"}
            gestures={touch}
            onZoomPct={setManualZoom}
            onFitWidth={() => setManualZoom("fit-width")}
            onScaleChange={(s) => setScalePct(s * 100)}
          >
            {(scale) => (
              <>
                <FieldOverlay
                  fields={pageFields}
                  scale={scale}
                  pageWidth={pageMeta.width}
                  pageHeight={pageMeta.height}
                  selectedFieldId={selectedFieldId}
                  tool={tool}
                  onSelect={selectField}
                  printedText={printedText}
                />
              </>
            )}
          </PdfViewer>

          {mode === "fill" && docked && (
            <FillNavigatorOverlay avoidCorner={!openPanels.properties} />
          )}
          <ViewCapsule
            pageCount={doc.page_count}
            scalePct={scalePct}
            compact={!docked}
            onZoom={(delta) => {
              manualZoomField.current = zoomField;
              nudgeZoom(delta);
            }}
            onZoomMode={setManualZoom}
          />
        </div>
        {docked && openPanels.properties && (
          <FieldProperties onCollapse={() => togglePanel("properties")} />
        )}

        {docked && !openPanels.pages && (
          <div className="absolute left-3 top-3 z-30">
            <PanelToggle
              side="left"
              open={false}
              onToggle={() => togglePanel("pages")}
              className="size-9 rounded-md border border-border bg-surface"
            />
          </div>
        )}
        {docked && !openPanels.properties && (
          <div className="absolute right-3 top-3 z-30">
            <PanelToggle
              side="right"
              open={false}
              onToggle={() => togglePanel("properties")}
              className="size-9 rounded-md border border-border bg-surface"
            />
          </div>
        )}

      </div>

      {!docked && (
        <>

          <div
            className="flex shrink-0 flex-col bg-surface"
            style={keyboardInset ? { paddingBottom: keyboardInset } : undefined}
          >
            {mode === "fill" && <FillContextBar />}
            <EditorDockBar open={panel} onOpen={setPanel} />
          </div>
          <PanelDock panel={panel === "pages" ? "pages" : null} size={size} portrait={portrait} onClose={closePanel}>
            <FieldSidebar pdfUrl={pdfUrl ?? ""} pageActions={pageActions} show="pages" framed={false} />
          </PanelDock>
          <PanelDock panel={panel === "fields" ? "fields" : null} size={size} portrait={portrait} onClose={closePanel}>
            <FieldSidebar pdfUrl={pdfUrl ?? ""} pageActions={pageActions} show="fields" framed={false} />
          </PanelDock>
          <PanelDock panel={panel === "properties" ? "properties" : null} size={size} portrait={portrait} onClose={closePanel}>
            <FieldProperties framed={false} />
          </PanelDock>
          <PanelDock
            panel={panel === "tools" ? "tools" : null}
            title={mode === "fill" ? t("panels.actions") : t("panels.tools")}
            size={size}
            portrait={portrait}
            onClose={closePanel}
          >
            <EditorTools
              stacked
              filling={mode === "fill"}
              fieldCount={allFields.length}
              filledCount={filledCount}
              detecting={detecting}
              onDetect={() => void detectFields()}
              onClearFill={() => {
                clearFillValues(allFields.map((f) => f.id));
                toast.message(t("editor.draftCleared"));
              }}
              currentVersion={currentVersion}
              onOpenVersions={() => setVersionCenterOpen(true)}
              onSave={() => void save()}
              saving={saveState === "saving"}
            />
          </PanelDock>
        </>
      )}
      {import.meta.env.DEV && mode === "fill" && <SpeechDebugPanel />}
      </FillSpeechProvider>

      <Dialog open={confirmFirstVersion} onOpenChange={setConfirmFirstVersion}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("editor.firstVersionTitle")}</DialogTitle>
            <DialogDescription>{t("editor.firstVersionBody1")}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmFirstVersion(false)}>
              {t("editor.checkAgain")}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setConfirmFirstVersion(false);
                void createVersion();
              }}
            >
              {t("editor.createVersion")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={versionCenterOpen} onOpenChange={setVersionCenterOpen}>
        <DialogContent className="h-[92vh] w-[96vw] max-w-[1400px] p-0">
          {doc && templateId && (
            <VersionCenterPanel
              templateId={templateId}
              currentVersion={currentVersion}
              currentPage={currentPage}
              pageWidthPts={pageMeta.width}
              pageHeightPts={pageMeta.height}
              pdfUrl={pdfUrl ?? ""}
              isOpen={versionCenterOpen}
              onClose={() => setVersionCenterOpen(false)}
              onRestored={() => void refreshFromServer()}
            />
          )}
        </DialogContent>
      </Dialog>

      <PrintSetupDialog
        open={printSetupOpen}
        onOpenChange={setPrintSetupOpen}
        rendering={rendering}

        onPreview={() => void previewPdf({ withPrintAppearance: true })}

        onDone={() => {
          setPrintSetupOpen(false);
          void renderPdf({ withPrintAppearance: true });
        }}
      />

      <SubjectSwitchDialog />
    </>
  );
}
