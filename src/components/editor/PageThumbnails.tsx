import { ChevronDown, ChevronUp, Copy, RotateCw, Trash2 } from "lucide-react";
import { acquirePdf, releasePdf } from "@/lib/pdfDocument";
import type React from "react";
import { memo, useEffect, useRef, useState } from "react";
import type * as pdfjs from "pdfjs-dist";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export const PageThumbnails = memo(function PageThumbnails({
  url,
  pages,
  currentPage,
  onSelect,
  actions,
  compact = false,
}: {
  url: string;
  pages: { page: number; fieldCount: number }[];
  currentPage: number;
  onSelect: (page: number) => void;

  actions?: {
    onDelete: (page: number) => void;
    onDuplicate: (page: number) => void;
    onRotate: (page: number, degrees: number) => void;
    onMove: (from: number, to: number) => void;
  };
  compact?: boolean;
}) {
  const [epoch, setEpoch] = useState(0);
  const pdfRef = useRef<pdfjs.PDFDocumentProxy | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdf = await acquirePdf(url);
        if (cancelled) return;
        pdfRef.current = pdf;
        setEpoch((n) => n + 1);
      } catch {

      }
    })();
    return () => {
      cancelled = true;
      pdfRef.current = null;

      releasePdf(url);
    };
  }, [url]);

  return (
    <div className="space-y-2">
      {pages.map((p) => (
        <div key={`${p.page}-${epoch}`}>
          <Thumbnail
            pdf={pdfRef.current}
            page={p.page}
            fieldCount={p.fieldCount}
            active={p.page === currentPage}
            onSelect={onSelect}
            actions={actions}

            canMoveUp={p.page > 1}
            canMoveDown={p.page < pages.length}

            deletable={pages.length > 1}
            compact={compact}
          />
        </div>
      ))}
    </div>
  );
});

const Thumbnail = memo(function Thumbnail({
  pdf,
  page,
  fieldCount,
  active,
  onSelect,
  actions,
  canMoveUp,
  canMoveDown,
  deletable,
  compact,
}: {
  pdf: pdfjs.PDFDocumentProxy | null;
  page: number;
  fieldCount: number;
  active: boolean;
  onSelect: (page: number) => void;
  actions?: {
    onDelete: (page: number) => void;
    onDuplicate: (page: number) => void;
    onRotate: (page: number, degrees: number) => void;
    onMove: (from: number, to: number) => void;
  };
  canMoveUp: boolean;
  canMoveDown: boolean;
  deletable: boolean;
  compact: boolean;
}) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendered = useRef<{ pdf: pdfjs.PDFDocumentProxy; page: number; compact: boolean } | null>(null);

  const [onScreen, setOnScreen] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (typeof IntersectionObserver === "undefined") {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setOnScreen(entry.isIntersecting);
      },

      { root: null, rootMargin: "400px 0px" },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !onScreen) return;
    if (rendered.current?.pdf === pdf && rendered.current.page === page && rendered.current.compact === compact) return;
    let cancelled = false;
    let renderTask: pdfjs.RenderTask | undefined;
    (async () => {
      try {
        const pdfPage = await pdf.getPage(page);
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const unscaled = pdfPage.getViewport({ scale: 1 });

        const dpr = window.devicePixelRatio || 1;
        const shownWidth = canvas.clientWidth || (compact ? 72 : 96);
        const viewport = pdfPage.getViewport({ scale: (shownWidth * dpr) / unscaled.width });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        renderTask = pdfPage.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (!cancelled) rendered.current = { pdf, page, compact };
      } catch {

      }
    })();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, page, compact, onScreen]);

  const onDelete = actions && deletable ? () => actions.onDelete(page) : undefined;

  return (
    <div className="group/thumb relative" ref={hostRef}>
      {actions && onScreen && (

        <div
          data-testid={`page-actions-${page}`}
          className={cn(
            "absolute right-2 top-2 z-10 flex gap-0.5 rounded-md border border-border bg-surface/95 p-0.5 shadow-float backdrop-blur",
            "opacity-0 transition-opacity focus-within:opacity-100 group-hover/thumb:opacity-100",
          )}
        >

          <TileAction
            action="pageStrip.moveUp" page={page} label={t("pageStrip.moveUp", { page })}
            disabled={!canMoveUp}
            onClick={() => actions.onMove(page, page - 1)}
          >
            <ChevronUp className="size-3.5" />
          </TileAction>
          <TileAction
            action="pageStrip.moveDown" page={page} label={t("pageStrip.moveDown", { page })}
            disabled={!canMoveDown}
            onClick={() => actions.onMove(page, page + 1)}
          >
            <ChevronDown className="size-3.5" />
          </TileAction>
          <TileAction action="pageStrip.rotate" page={page} label={t("pageStrip.rotate", { page })} onClick={() => actions.onRotate(page, 90)}>
            <RotateCw className="size-3.5" />
          </TileAction>
          <TileAction action="pageStrip.duplicate" page={page} label={t("pageStrip.duplicate", { page })} onClick={() => actions.onDuplicate(page)}>
            <Copy className="size-3.5" />
          </TileAction>
          {onDelete && (
            <TileAction action="pageStrip.remove" page={page} label={t("pageStrip.remove", { page })} onClick={onDelete}>
              <Trash2 className="size-3.5" />
            </TileAction>
          )}
        </div>
      )}
      <button
        type="button"
        data-log-action="pageStrip.select"
        data-log-page={page}
        onClick={() => onSelect(page)}
        onKeyDown={(e) => {
          if (!onDelete) return;

          if (e.key !== "Delete") return;
          e.preventDefault();

          e.stopPropagation();
          onDelete();
        }}
        aria-current={active ? "page" : undefined}
        aria-label={t("pageStrip.tile", { page, count: fieldCount })}
        className={cn(
          "group/tile w-full rounded-md p-1.5 text-left",
          "transition-[background-color,transform] duration-200 ease-out",
          active ? "bg-accent-soft" : "hover:-translate-y-px hover:bg-elevated/60",
          actions && "cursor-grab active:cursor-grabbing",
        )}
      >

        <div
          className={cn(
            "aspect-[5/7] overflow-hidden rounded-sm bg-white transition-shadow duration-150",
            active
              ? "shadow-[0_0_0_2px_var(--color-accent-line),0_6px_16px_-8px_rgb(0_0_0/0.8)]"
              : "shadow-[0_0_0_1px_var(--color-border),0_2px_6px_-4px_rgb(0_0_0/0.6)] group-hover/tile:shadow-[0_0_0_1px_var(--color-muted-foreground),0_6px_14px_-8px_rgb(0_0_0/0.7)]",
          )}
        >
          <canvas ref={canvasRef} className="block size-full object-contain" />
        </div>
        <div className="mt-1.5 flex items-center justify-between px-0.5 text-micro">
          <span className={cn(active ? "font-medium text-foreground" : "text-muted-foreground")}>
            {t("pageStrip.short", { page })}
          </span>
          {fieldCount > 0 && (
            <span className="tabular-nums text-muted-foreground">{fieldCount}</span>
          )}
        </div>
      </button>
    </div>
  );
});

function TileAction({
  action,
  page,
  label,
  onClick,
  disabled = false,
  children,
}: {
  action: string;
  page: number;
  label: string;
  onClick: () => void;

  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-log-action={action}
      data-log-page={page}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        "flex size-6 items-center justify-center rounded-sm transition-colors",
        "disabled:pointer-events-none disabled:opacity-30",
        "text-foreground hover:bg-elevated",
      )}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {children}
    </button>
  );
}
