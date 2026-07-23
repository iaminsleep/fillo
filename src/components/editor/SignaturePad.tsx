import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trimToInk } from "@/lib/trimToInk";
import { useT } from "@/i18n";

const OVERSAMPLE = 3;

export function SignaturePad({
  onSave,
  busy,
}: {
  onSave: (png: Blob, name: string) => void | Promise<void>;
  busy?: boolean;
}) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const points = useRef<{ x: number; y: number }[]>([]);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [name, setName] = useState(() => t("signature.defaultName"));

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width === 0) return;
      canvas.width = Math.round(rect.width * OVERSAMPLE);
      canvas.height = Math.round(rect.height * OVERSAMPLE);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(OVERSAMPLE, OVERSAMPLE);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#101319";
      ctx.lineWidth = 2.2;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const stroke = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    const pts = points.current;
    if (!ctx || pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mid = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mid.x, mid.y);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  }, []);

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    points.current = [];
    setHasInk(false);
  };

  const save = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const trimmed = trimToInk(canvas, 8 * OVERSAMPLE);
    if (!trimmed) return;
    const png = await new Promise<Blob | null>((resolve) => trimmed.toBlob(resolve, "image/png"));
    if (png) await onSave(png, name);
  };

  return (
    <div className="space-y-3">
      <div
        ref={hostRef}
        className="relative h-40 overflow-hidden rounded-md border border-dashed border-border bg-white"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
          aria-label={t("signature.pad")}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            points.current = [at(e)];
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            points.current.push(at(e));
            stroke();
            if (!hasInk) setHasInk(true);
          }}
          onPointerUp={() => {
            drawing.current = false;
            points.current = [];
          }}
          onPointerCancel={() => {
            drawing.current = false;
            points.current = [];
          }}
        />

        <div className="pointer-events-none absolute inset-x-8 bottom-9 border-b border-paper-ink/25" />
        {!hasInk && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-small text-paper-ink/40">
            {t("signature.signHere")}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="signature-name">{t("signature.nameLabel")}</Label>
        <Input
          id="signature-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("signature.defaultName")}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={clear} disabled={!hasInk}>
          <Eraser className="size-4" />
          {t("signature.erase")}
        </Button>
        <Button type="button" onClick={() => void save()} disabled={!hasInk || busy}>
          {t("signature.save")}
        </Button>
      </div>
    </div>
  );
}
