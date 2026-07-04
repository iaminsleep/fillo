import { useReportError } from "@/sdk/reportError";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/useIsomorphicLayoutEffect";
import { acquirePdf, releasePdf } from "@/lib/pdfDocument";
import type * as pdfjs from "pdfjs-dist";
import { usePdfGestures } from "@/lib/usePdfGestures";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export type ZoomMode = number | "fit-width" | "fit-page";

const MAX_RASTER_WIDTH = 4096;

function rasterRatio(scale: number, pageWidthPts = 595): number {
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const wanted = Math.min(dpr, 3);
  const widest = MAX_RASTER_WIDTH / Math.max(pageWidthPts * scale, 1);
  return Math.max(1, Math.min(wanted, widest));
}

interface PdfViewerProps {
  url: string;
  page: number;
  pageWidthPts: number;
  pageHeightPts: number;
  zoomMode: ZoomMode;
  onPageCount?: (n: number) => void;
  onScaleChange?: (scale: number) => void;
  children?: (scale: number) => ReactNode;
  className?: string;

  frame?: "roomy" | "snug" | "tight";

  gestures?: boolean;
  onZoomPct?: (pct: number) => void;
  onFitWidth?: () => void;
}

export function PdfViewer({
  url,
  page,
  pageWidthPts,
  pageHeightPts,
  zoomMode,
  onPageCount,
  onScaleChange,
  children,
  className,
  frame = "roomy",
  gestures = false,
  onZoomPct,
  onFitWidth,
}: PdfViewerProps) {
  const t = useT();
  const reportError = useReportError();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const onScaleChangeRef = useRef(onScaleChange);
  onScaleChangeRef.current = onScaleChange;
  const [calculatedScale, setScale] = useState<number | null>(null);
  const scale = calculatedScale ?? 1;
  const [error, setError] = useState<string | null>(null);
  const [docEpoch, setDocEpoch] = useState(0);
  const pdfRef = useRef<pdfjs.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjs.RenderTask | null>(null);

  useEffect(() => {
    setError(null);
    setDocEpoch(0);

    if (!url) return;

    let cancelled = false;
    (async () => {
      try {
        const pdf = await acquirePdf(url);
        if (cancelled) return;
        pdfRef.current = pdf;
        onPageCount?.(pdf.numPages);
        setDocEpoch((n) => n + 1);
      } catch (e) {

        if (cancelled) return;

        console.warn("[fillo] PDF load failed", e);
        setError(t("viewer.loadFailed"));
        reportError(e, { kind: "pdf", code: "pdf.load_failed" });
      }
    })();
    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      pdfRef.current = null;

      releasePdf(url);
    };
  }, [url]);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const computeScale = () => {

      const [padX, padY] = frame === "tight" ? [12, 20] : frame === "snug" ? [48, 72] : [112, 152];
      const availW = Math.max(container.clientWidth - padX, 120);
      const availH = Math.max(container.clientHeight - padY, 160);
      let next: number;
      if (typeof zoomMode === "number") next = zoomMode / 100;
      else if (zoomMode === "fit-width") next = availW / pageWidthPts;
      else next = Math.min(availW / pageWidthPts, availH / pageHeightPts);
      if (!Number.isFinite(next) || next <= 0.05) next = Math.max(availW / pageWidthPts, 0.25);
      return next;
    };

    const update = () => {
      const next = computeScale();
      setScale(next);
      onScaleChangeRef.current?.(next);
    };
    update();
    const raf = requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(container);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [zoomMode, pageWidthPts, pageHeightPts, docEpoch, frame]);

  useEffect(() => {
    const pdf = pdfRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || docEpoch === 0) return;
    let cancelled = false;

    (async () => {
      try {
        renderTaskRef.current?.cancel();
        const pdfPage = await pdf.getPage(page);
        if (cancelled) return;
        const viewport = pdfPage.getViewport({ scale: scale * rasterRatio(scale, pageWidthPts) });
        const context = canvas.getContext("2d");
        if (!context) return;

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const task = pdfPage.render({ canvasContext: context, viewport });
        renderTaskRef.current = task;
        await task.promise;
      } catch (e) {
        if ((e as { name?: string })?.name === "RenderingCancelledException") return;
        if (!cancelled) {
          console.warn("[fillo] PDF draw failed", e);
          setError(t("viewer.drawFailed"));
          reportError(e, { kind: "pdf", code: "pdf.draw_failed" });
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [page, scale, url, docEpoch]);

  const viewRef = useRef({ scale: 0, scrollLeft: 0, scrollTop: 0, left: 0, top: 0, w: 0, h: 0 });

  const place = useCallback(() => {
    const el = containerRef.current;
    const surface = surfaceRef.current;
    if (!el || !surface) return null;
    const window = el.getBoundingClientRect();
    const sheet = surface.getBoundingClientRect();
    return {
      left: sheet.left - window.left + el.scrollLeft,
      top: sheet.top - window.top + el.scrollTop,
    };
  }, []);

  useEffect(() => {
    if (calculatedScale === null) return;
    const el = containerRef.current;
    const at = place();
    if (!el || !at) return;
    viewRef.current = {
      scale,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
      left: at.left,
      top: at.top,
      w: el.clientWidth,
      h: el.clientHeight,
    };
  }, [calculatedScale, place, scale]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const note = () => {
      viewRef.current.scrollLeft = el.scrollLeft;
      viewRef.current.scrollTop = el.scrollTop;
    };
    el.addEventListener("scroll", note, { passive: true });
    return () => el.removeEventListener("scroll", note);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    const was = viewRef.current;
    const at = place();
    if (!el || !at || was.scale === 0 || was.scale === scale || was.w === 0) return;

    const x = (was.scrollLeft + was.w / 2 - was.left) / was.scale;
    const y = (was.scrollTop + was.h / 2 - was.top) / was.scale;
    el.scrollLeft = x * scale + at.left - el.clientWidth / 2;
    el.scrollTop = y * scale + at.top - el.clientHeight / 2;
  }, [scale, place]);

  usePdfGestures({
    scrollRef: containerRef,
    surfaceRef,
    scalePct: scale * 100,
    onCommitZoom: (pct) => onZoomPct?.(pct),
    onFitWidth: () => onFitWidth?.(),
    enabled: gestures,
  });

  return (
    <div
      className={cn(

        "pdf-viewer h-full min-h-0 overflow-auto bg-canvas scrollbar-thin",
        frame === "tight" ? "p-1.5" : frame === "snug" ? "px-6 pb-16 pt-5" : "px-14 pb-24 pt-10",
        className,
      )}
      ref={containerRef}
      data-pdf-scroll-container
    >
      {error && (
        <div className="mb-3 text-body text-destructive" role="alert">
          {error}
        </div>
      )}

      <div
        ref={surfaceRef}
        className="relative mx-auto bg-white shadow-paper"
        data-pdf-page-surface
        style={{
          width: pageWidthPts * scale,
          height: pageHeightPts * scale,
        }}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
        {children?.(scale)}
      </div>
    </div>
  );
}
