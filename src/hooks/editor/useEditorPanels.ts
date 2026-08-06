import { useCallback, useState } from "react";
import type { DockPanel } from "@/components/editor/EditorDockBar";
import type { ZoomMode } from "@/components/viewer/PdfViewer";

const PANELS_KEY = "fillo.editor.panels";

type Side = "pages" | "properties";

function readOpen(): Record<Side, boolean> {
  try {
    const raw = localStorage.getItem(PANELS_KEY);
    if (raw) return { pages: true, properties: true, ...JSON.parse(raw) };
  } catch {

  }
  return { pages: true, properties: true };
}

export function useEditorPanels() {
  const [panel, setPanel] = useState<DockPanel>(null);
  const [openPanels, setOpenPanels] = useState<Record<Side, boolean>>(readOpen);
  const [zoomMode, setZoomMode] = useState<ZoomMode>("fit-width");
  const [scalePct, setScalePct] = useState(100);

  const togglePanel = useCallback((which: Side) => {
    setOpenPanels((prev) => {
      const next = { ...prev, [which]: !prev[which] };
      try {
        localStorage.setItem(PANELS_KEY, JSON.stringify(next));
      } catch {

      }
      return next;
    });
  }, []);

  const nudgeZoom = useCallback(
    (delta: number) => {
      setZoomMode((current) => {
        const base = typeof current === "number" ? current : scalePct;
        return Math.min(200, Math.max(40, Math.round(base + delta)));
      });
    },
    [scalePct],
  );

  return {
    panel,
    setPanel,
    openPanels,
    togglePanel,
    zoomMode,
    setZoomMode,
    scalePct,
    setScalePct,
    nudgeZoom,
  };
}
