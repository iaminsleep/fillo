import { ChevronDown, ChevronUp, GripHorizontal } from "lucide-react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useFieldNavigation } from "@/lib/useFieldNavigation";
import { VoiceDictationBar } from "@/components/editor/VoiceDictationBar";
import { useT } from "@/i18n";
import { userFacingStorageMessage } from "@/storage/errors";

const MARGIN = 16;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function FillNavigatorOverlay({ avoidCorner = false }: { avoidCorner?: boolean }) {
  const t = useT();
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const mode = useEditorStore((s) => s.mode);
  const lastPersistedAt = useFillStore((s) => s.lastPersistedAt);
  const saveFailed = useFillStore((s) => s.saveFailed);

  const [autosave, setAutosave] = useState<"saving" | "saved">("saved");
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ offsetX: number; offsetY: number; viewportLeft: number; viewportTop: number } | null>(
    null,
  );
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: -1, y: MARGIN });

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!lastPersistedAt) return;
    setAutosave("saving");
    const t = window.setTimeout(() => setAutosave("saved"), 700);
    return () => window.clearTimeout(t);
  }, [lastPersistedAt]);

  const [box, setBox] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const parent = overlayRef.current?.offsetParent as HTMLElement | null;
    if (!parent) return;
    const measure = () => setBox({ width: parent.clientWidth, height: parent.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [mounted]);

  useEffect(() => {
    const el = overlayRef.current;
    const box = el?.offsetParent as HTMLElement | null;
    if (!el || !box || isDragging) return;
    const maxX = Math.max(MARGIN, box.clientWidth - el.offsetWidth - MARGIN);
    const maxY = Math.max(MARGIN, box.clientHeight - el.offsetHeight - MARGIN);

    const startX = avoidCorner ? Math.max(MARGIN, maxX - 44) : maxX;
    setPosition((prev) => ({
      x: prev.x < 0 ? startX : clamp(prev.x, MARGIN, maxX),
      y: clamp(prev.y, MARGIN, maxY),
    }));
  }, [box.width, box.height, selectedFieldId, isDragging, mounted, avoidCorner]);

  const { selectedIdx, selectedField, totalFields, goToNeighbor } = useFieldNavigation();

  const onOverlayPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("button,input,[role='switch'],[data-no-drag]")) return;
    e.preventDefault();
    e.stopPropagation();
    const el = overlayRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportRect = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect();
    if (!viewportRect) return;
    setIsDragging(true);
    dragRef.current = {
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      viewportLeft: viewportRect.left,
      viewportTop: viewportRect.top,
    };
    el.setPointerCapture(e.pointerId);
  };

  const onOverlayPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = overlayRef.current;
    if (!drag || !el) return;
    const box = el.offsetParent as HTMLElement | null;
    if (!box) return;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    setPosition({
      x: clamp(
        e.clientX - drag.viewportLeft - drag.offsetX,
        MARGIN,
        Math.max(MARGIN, box.clientWidth - width - MARGIN),
      ),
      y: clamp(
        e.clientY - drag.viewportTop - drag.offsetY,
        MARGIN,
        Math.max(MARGIN, box.clientHeight - height - MARGIN),
      ),
    });
  };

  const onOverlayPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    try {
      overlayRef.current?.releasePointerCapture(e.pointerId);
    } catch {

    }
  };

  if (mode !== "fill" || totalFields === 0 || !mounted) return null;

  return (
    <div
      ref={overlayRef}
      data-testid="fill-navigator"
      className={cn(
        "pointer-events-auto absolute z-50",
        isDragging ? "cursor-crosshair" : "cursor-move",
      )}
      style={{ left: position.x, top: position.y, visibility: position.x < 0 ? "hidden" : undefined }}
      onPointerDown={onOverlayPointerDown}
      onPointerMove={onOverlayPointerMove}
      onPointerUp={onOverlayPointerUp}
      onPointerCancel={onOverlayPointerUp}
    >
      <div className="w-[318px] rounded-lg border border-border bg-surface/92 shadow-panel backdrop-blur">

        <div className="flex items-center gap-1.5 border-b border-border/70 px-2 py-1.5">
          <div
            data-drag-handle
            className="shrink-0 cursor-move text-muted-foreground"
            aria-label={t("fill.moveOverlay")}
          >
            <GripHorizontal className="size-3.5" />
          </div>
          <div className="min-w-0 flex-1 truncate text-small font-medium text-foreground">
            {selectedField ? selectedField.label || selectedField.id : t("fill.chooseField")}
          </div>
          <div className="shrink-0 text-micro tabular-nums text-muted-foreground">
            {selectedIdx >= 0 ? selectedIdx + 1 : "—"}/{totalFields}
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <span
                data-draft-state={saveFailed ? "failed" : autosave}
                className={cn(
                  "size-1.5 shrink-0 rounded-full transition-colors",
                  saveFailed
                    ? "bg-destructive"
                    : autosave === "saving"
                      ? "bg-accent-line"
                      : "bg-success",
                )}
                aria-label={
                  saveFailed
                    ? t("fill.draftNotSaved")
                    : autosave === "saving"
                      ? t("fill.saving")
                      : t("fill.draftSaved")
                }
              />
            </TooltipTrigger>
            <TooltipContent>
              {saveFailed
                ? `${t("fill.draftNotSaved")} — ${userFacingStorageMessage(saveFailed, t)}`
                : autosave === "saving"
                  ? t("fill.savingDraft")
                  : t("fill.draftSaved")}
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-center gap-1 px-1.5 py-1.5">
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="size-7 shrink-0"
            aria-label={t("fill.previousField")}
            data-no-drag
            onClick={() => goToNeighbor(true)}
          >
            <ChevronUp className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="size-7 shrink-0"
            aria-label={t("fill.nextField")}
            data-no-drag
            onClick={() => goToNeighbor(false)}
          >
            <ChevronDown className="size-4" />
          </Button>
          <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden />
          <div className="pointer-events-auto min-w-0 flex-1">
            <VoiceDictationBar />
          </div>
        </div>
      </div>
    </div>
  );
}
