import { useRef, useState, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/useIsomorphicLayoutEffect";
import { cn } from "@/lib/utils";

const MIN_BAR_SCALE = 0.62;
const MAX_BAR_SCALE = 1;

export const OVERLAY_BAR_HEIGHT = 42;

export const OVERLAY_TAIL = 9;

export function overlayBarScale(pageScale: number): number {
  if (!Number.isFinite(pageScale) || pageScale <= 0) return MAX_BAR_SCALE;
  return Math.min(MAX_BAR_SCALE, Math.max(MIN_BAR_SCALE, pageScale));
}

export interface OverlayBarPlacement {

  centre: number;
  top: number;
  above: boolean;
  scale: number;

  pageWidth: number;
}

export function overlayBarPosition(box: {
  top: number;
  height: number;
  left: number;
  width: number;
  pageWidth: number;
  scale: number;
}): OverlayBarPlacement {
  const scale = overlayBarScale(box.scale);
  const gap = OVERLAY_TAIL * scale;
  return {
    centre: box.left + box.width / 2,

    top:
      box.top >= OVERLAY_BAR_HEIGHT * scale + gap
        ? box.top - gap - OVERLAY_BAR_HEIGHT * scale
        : box.top + box.height + gap,
    above: box.top >= OVERLAY_BAR_HEIGHT * scale + gap,
    scale,
    pageWidth: box.pageWidth,
  };
}

export function OverlayActionBar({
  label,
  centre,
  top,
  above,
  scale,
  pageWidth,
  testId,
  ownerAttr,
  children,
}: OverlayBarPlacement & {
  label: ReactNode;
  testId: string;
  ownerAttr: Record<string, string>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const [width, setWidth] = useState<number | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measured = el.getBoundingClientRect().width;
    if (width === null || Math.abs(measured - width) > 0.5) setWidth(measured);
  });

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setWidth(el.getBoundingClientRect().width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const half = (width ?? 0) / 2;
  const left = Math.min(Math.max(centre, half), Math.max(half, pageWidth - half));

  const tailLeft =
    width === null
      ? null
      : Math.min(Math.max(width / 2 + (centre - left), 14 * scale), width - 14 * scale) / scale;

  return (
    <div
      ref={ref}
      className={cn(
        "absolute z-40 flex items-center gap-4 whitespace-nowrap rounded-xl",

        "border border-border bg-surface-raised px-2 py-1 shadow-panel",
      )}
      data-testid={testId}
      {...ownerAttr}
      style={{
        left,
        top,
        height: OVERLAY_BAR_HEIGHT,

        transform: `translateX(-50%) scale(${scale})`,
        transformOrigin: "center top",
      }}
      onPointerDown={(e) => {

        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <span className="max-w-[130px] truncate ps-1.5 text-ui text-foreground">{label}</span>
      <div className="flex items-center">{children}</div>
      {tailLeft !== null && <BubbleTail down={above} left={tailLeft} />}
    </div>
  );
}

function BubbleTail({ down, left }: { down: boolean; left: number }) {
  const base = "absolute size-0 -translate-x-1/2 border-x-[9px] border-x-transparent";
  return (
    <>
      <span
        aria-hidden
        data-testid="bubble-tail"
        style={{ left }}
        className={cn(
          base,
          down
            ? "top-full border-t-[9px] border-t-border"
            : "bottom-full border-b-[9px] border-b-border",
        )}
      />
      <span
        aria-hidden
        style={{ left }}
        className={cn(
          base,
          down
            ? "top-[calc(100%-1px)] border-t-[9px] border-t-surface-raised"
            : "bottom-[calc(100%-1px)] border-b-[9px] border-b-surface-raised",
        )}
      />
    </>
  );
}
