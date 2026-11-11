import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { useEditorStore, useEditorStoreApi, useFillStoreApi } from "@/stores/StoreProvider";
import { FieldOverlay } from "@/components/editor/FieldOverlay";
import { FieldSidebar } from "@/components/editor/FieldSidebar";
import { FillNavigatorOverlay } from "@/components/editor/FillNavigatorOverlay";
import { FillSpeechProvider } from "@/features/speech/hooks/FillSpeechContext";
import { AppAppearanceProvider } from "@/components/settings/AppAppearance";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppI18nProvider } from "@/i18n";
import { FilloProvider } from "@/sdk/FilloProvider";
import { createFillo } from "@/sdk/fillo";
import "@/index.css";
import type { TemplateField } from "@/types";

const PAGE_WIDTH = 640;
const PAGE_HEIGHT = 420;

function field(id: string, index: number): TemplateField {
  return {
    id,
    label: id,
    type: "text",
    x: 40,
    y: 40 + index * 90,
    width: 480,
    height: 48,
    style: { font_family: "handwriting", font_size: 16, font_weight: "normal", align: "left" },
    required: false,
    multiline: false,
  };
}

const PRINTED_TEXT = [

  { text: "corner", x: 8, y: 130 + 24 * 5 + 58, width: 30, height: 12 },

  { text: "Committee decision", x: 175, y: 62, width: 45, height: 12 },
];

const LINE_PITCH = 24;

function blockFields(): TemplateField[] {
  return [
    field("before", 0),
    {
      id: "notes",
      label: "notes",
      type: "multiline",
      x: 40,
      y: 130,

      width: 220,
      height: LINE_PITCH * 5,
      style: {
        font_family: "handwriting",
        font_size: 14,
        font_weight: "normal",
        align: "left",
        line_height: LINE_PITCH,
      },
      required: false,
      multiline: true,
    },
    { ...field("after", 0), y: 130 + LINE_PITCH * 5 + 20 },

    { ...field("corner", 0), x: 8, y: 130 + LINE_PITCH * 5 + 55, width: 60, height: 20 },

    { ...field("hh", 0), x: 200, y: 130 + LINE_PITCH * 5 + 55, width: 22, height: 20 },

    {
      ...field("The following safety measures were taken during the inspection", 0),
      y: 130 + LINE_PITCH * 5 + 90,
    },
  ];
}

function packedCandidates() {
  const at = (i: number, x: number, w: number, y: number, confidence: number) => ({
    id: `cand_${i}`,
    page: 1,
    suggested_id: `field_${i}`,
    label: `field_${i}`,
    type: "text" as const,
    x,
    y,
    width: w,
    height: 20,
    confidence,
    source: "underscore" as const,
  });
  return [

    at(1, 40, 31, 60, 0.82),
    at(2, 78, 61, 60, 0.92),
    at(3, 148, 15, 60, 0.82),
    at(4, 170, 55, 60, 0.92),
    at(5, 235, 49, 60, 0.92),

    at(6, 40, 480, 110, 0.92),
    at(7, 40, 480, 136, 0.45),
    at(8, 40, 480, 162, 0.92),
  ];
}

const BLOCK_TEXT = [
  "Initial assessment complete.",
  "The patient reports fatigue.",
  "Medication was reviewed.",
  "Follow-up is scheduled.",
].join("\n");

function EditorFixture() {
  const editorStoreApi = useEditorStoreApi();
  const fillStoreApi = useFillStoreApi();
  const [scale, setScale] = useState(1);
  const [showSidebar, setShowSidebar] = useState(false);
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const selectField = useEditorStore((s) => s.selectField);
  const design = new URLSearchParams(window.location.search).has("design");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fields = design ? [] : blockFields();
    editorStoreApi.setState({
      pages: [{ page: 1, width: PAGE_WIDTH, height: PAGE_HEIGHT, fields }],
      currentPage: 1,
      mode: design || params.get("mode") === "markup" ? "design" : "fill",
      tool: "select",
      selectedIds: design ? [] : [fields[0].id],
      selectedFieldId: design ? null : fields[0].id,

      candidates: design || params.has("suggest") ? packedCandidates() : [],
      candidateFilter: "all",
    });
    fillStoreApi.setState({
      values: design ? {} : { notes: BLOCK_TEXT },
      past: [],
      future: [],
    });
    const zoom = Number(params.get("scale"));
    if (Number.isFinite(zoom) && zoom > 0) setScale(zoom);
    setShowSidebar(params.has("sidebar"));
  }, [design, editorStoreApi, fillStoreApi]);

  if (!pages.length) return <div data-testid="harness-loading">loading…</div>;

  return (
    <div className="flex p-4" data-testid="editor-fixture">
      {showSidebar && (
        <div className="mr-4 h-[560px]">
          <FieldSidebar pdfUrl="" />
        </div>
      )}
      <div className="min-w-0">
        <div
          className="relative mt-4 border border-border bg-surface"
          style={{ width: PAGE_WIDTH * scale, height: PAGE_HEIGHT * scale }}
          data-pdf-scroll-container
        >
          <FieldOverlay
            fields={pages[0].fields}
            scale={scale}
            pageWidth={PAGE_WIDTH}
            pageHeight={PAGE_HEIGHT}
            selectedFieldId={selectedFieldId}
            tool="select"
            onSelect={selectField}
            printedText={PRINTED_TEXT}
          />
          {!design && <FillNavigatorOverlay />}
        </div>
      </div>
      <pre data-testid="selected-field">{selectedIds.join(",")}</pre>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <FilloProvider client={createFillo()}>
    <AppAppearanceProvider>
      <AppI18nProvider>
        <TooltipProvider delayDuration={250}>
          <FillSpeechProvider>
            <EditorFixture />
          </FillSpeechProvider>
        </TooltipProvider>
      </AppI18nProvider>
    </AppAppearanceProvider>
  </FilloProvider>,
);
