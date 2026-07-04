import { useEffect, useRef, type RefObject } from "react";

const MIN_PCT = 30;
const MAX_PCT = 400;

export function usePdfGestures({
  scrollRef,
  surfaceRef,
  scalePct,
  onCommitZoom,
  onFitWidth,
  enabled,
}: {
  scrollRef: RefObject<HTMLElement | null>;
  surfaceRef: RefObject<HTMLElement | null>;

  scalePct: number;
  onCommitZoom: (pct: number) => void;
  onFitWidth: () => void;
  enabled: boolean;
}): void {

  const latest = useRef({ scalePct, onCommitZoom, onFitWidth });
  latest.current = { scalePct, onCommitZoom, onFitWidth };

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || !enabled) return;

    const points = new Map<number, { x: number; y: number }>();
    let startSpread = 0;
    let factor = 1;
    let lastTap = 0;

    const surface = () => surfaceRef.current;

    const spread = () => {
      const [a, b] = [...points.values()];
      if (!a || !b) return 0;
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    const endPinch = () => {
      const el = surface();
      if (el) {
        el.style.transform = "";
        el.style.transformOrigin = "";
        el.style.transition = "";
      }
      scroller.style.touchAction = "";
      if (factor !== 1) {
        const next = Math.round(
          Math.min(MAX_PCT, Math.max(MIN_PCT, latest.current.scalePct * factor)),
        );
        latest.current.onCommitZoom(next);
      }
      startSpread = 0;
      factor = 1;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (points.size === 2) {
        startSpread = spread();
        factor = 1;

        scroller.style.touchAction = "none";
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!points.has(e.pointerId)) return;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (points.size !== 2 || startSpread <= 0) return;
      const now = spread();
      if (now <= 0) return;
      factor = Math.min(
        MAX_PCT / latest.current.scalePct,
        Math.max(MIN_PCT / latest.current.scalePct, now / startSpread),
      );
      const el = surface();
      if (el) {
        el.style.transformOrigin = "center center";
        el.style.transform = `scale(${factor})`;
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!points.has(e.pointerId)) return;
      points.delete(e.pointerId);
      if (points.size < 2 && startSpread > 0) endPinch();
    };

    const onTap = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const now = Date.now();
      const isDouble = now - lastTap < 300;
      lastTap = now;
      if (!isDouble || points.size > 0) return;
      if (latest.current.scalePct > 130) latest.current.onFitWidth();
      else latest.current.onCommitZoom(220);
    };

    scroller.addEventListener("pointerdown", onDown);
    scroller.addEventListener("pointermove", onMove);
    scroller.addEventListener("pointerup", onUp);
    scroller.addEventListener("pointercancel", onUp);
    scroller.addEventListener("pointerup", onTap);
    return () => {
      scroller.removeEventListener("pointerdown", onDown);
      scroller.removeEventListener("pointermove", onMove);
      scroller.removeEventListener("pointerup", onUp);
      scroller.removeEventListener("pointercancel", onUp);
      scroller.removeEventListener("pointerup", onTap);
      scroller.style.touchAction = "";
    };
  }, [scrollRef, surfaceRef, enabled]);
}
