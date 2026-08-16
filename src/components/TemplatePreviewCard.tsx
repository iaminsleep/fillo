import type React from "react";
import { useIsomorphicLayoutEffect } from "@/lib/useIsomorphicLayoutEffect";
import { usePortalContainer } from "@/sdk/portalContainer";
import { acquirePdf, releasePdf } from "@/lib/pdfDocument";
import { forwardRef, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { TemplateCatalogItem } from "@/lib/catalog";
import { formatRelative } from "@/lib/format";
import { useWorkspace } from "@/storage";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n";

export const TemplatePreviewCard = forwardRef<
  HTMLDivElement,
  {
    item: TemplateCatalogItem;

    side?: "top" | "bottom";
    className?: string;
    style?: React.CSSProperties;
  }
>(function TemplatePreviewCard({ item, side = "top", className, style }, ref) {
  const t = useT();
  const locale = useLocale();
  const documentId = item.summary.document_id;

  return (
    <div
      ref={ref}
      data-testid="template-preview"
      style={style}
      className={cn(
        "pointer-events-none z-50 w-[22rem] rounded-xl border-2 border-accent-line bg-surface p-3 shadow-dialog",
        className,
      )}
    >
      <div className="flex gap-3">
        <PageThumb documentId={documentId} />
        <dl className="min-w-0 flex-1 space-y-1.5 text-small">
          <div className="truncate text-body font-medium text-foreground" title={item.filename}>
            {item.filename}
          </div>
          <Row label={t("templatesList.version")} value={`v${item.summary.current_version}`} />
          <Row
            label={t("templatesList.pagesLabel")}
            value={String(item.page_count)}
          />
          <Row
            label={t("templatesList.fieldsLabel")}
            value={
              item.field_count === 0
                ? t("templatesList.notMarkedUp")
                : t("templatesList.fieldsCount", { count: item.field_count })
            }
          />
          <Row label={t("templatesList.changed")} value={formatRelative(item.summary.updated_at, locale)} />
          {item.template?.draft_has_unversioned_changes && (
            <div className="pt-0.5 text-micro text-warning">{t("templatesList.unversioned")}</div>
          )}
        </dl>
      </div>
      <Tail side={side} />
    </div>
  );
});

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right text-foreground">{value}</dd>
    </div>
  );
}

function Tail({ side }: { side: "top" | "bottom" }) {
  const down = side === "top";
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute left-8 size-0 border-x-8 border-x-transparent",
          down
            ? "top-full border-t-8 border-t-accent-line"
            : "bottom-full border-b-8 border-b-accent-line",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "absolute left-8 size-0 border-x-8 border-x-transparent",
          down
            ? "top-[calc(100%-2px)] border-t-8 border-t-surface"
            : "bottom-[calc(100%-2px)] border-b-8 border-b-surface",
        )}
      />
    </>
  );
}

function PageThumb({ documentId }: { documentId: string }) {
  const t = useT();
  const workspace = useWorkspace();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;

    (async () => {

      const url = await workspace.getDocumentObjectUrl(documentId);
      try {
        const pdf = await acquirePdf(url);
        if (cancelled) return;
        const page = await pdf.getPage(1);
        const unscaled = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 116 / unscaled.width });
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) setState("ready");
      } catch {
        if (!cancelled) setState("error");
      } finally {
        releasePdf(url);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [documentId, workspace]);

  return (
    <div className="w-[116px] shrink-0 overflow-hidden rounded-md border border-border bg-white">
      {state === "error" ? (
        <div className="flex h-[150px] items-center justify-center p-2 text-center text-micro text-muted-foreground">
          {t("templatesList.noPreview")}
        </div>
      ) : (
        <canvas ref={canvasRef} className="block h-auto w-full" />
      )}
    </div>
  );
}

const GAP = 12;
const EDGE = 8;
const CARD_WIDTH = 352;

const ASSUMED_HEIGHT = 190;

export function AnchoredTemplatePreview({
  item,
  anchor,
}: {
  item: TemplateCatalogItem;
  anchor: HTMLElement | null;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const container = usePortalContainer();
  const [height, setHeight] = useState<number | null>(null);
  const [box, setBox] = useState<{ left: number; top: number; side: "top" | "bottom" } | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => setHeight(el.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [anchor, item.summary.id]);

  useEffect(() => {
    if (!anchor) {
      setBox(null);
      return;
    }
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const card = height ?? ASSUMED_HEIGHT;
      const roomBelow = window.innerHeight - rect.bottom - GAP - EDGE;
      const roomAbove = rect.top - GAP - EDGE;

      const below = card <= roomBelow || roomBelow >= roomAbove;
      const wanted = below ? rect.bottom + GAP : rect.top - GAP - card;
      setBox({
        left: Math.min(Math.max(rect.left + EDGE, EDGE), window.innerWidth - CARD_WIDTH - EDGE),
        top: Math.min(Math.max(wanted, EDGE), Math.max(EDGE, window.innerHeight - card - EDGE)),
        side: below ? "bottom" : "top",
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [anchor, height]);

  if (!anchor || !box) return null;

  return createPortal(
    <TemplatePreviewCard
      ref={cardRef}
      item={item}
      side={box.side}
      className="fixed"
      style={{ left: box.left, top: box.top }}
    />,
    container ?? document.body,
  );
}
