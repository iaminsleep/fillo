import { useEffect, useState } from "react";
import { useFillSpeechOptional } from "../hooks/FillSpeechContext";
import { getSpeechMetrics } from "../utils/performance";
import { useT } from "@/i18n";
import { useEditorLayout } from "@/hooks/useEditorLayout";

export function SpeechDebugPanel() {
  const t = useT();
  const { docked } = useEditorLayout();

  const speech = useFillSpeechOptional();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyD") {
        e.preventDefault();
        setVisible((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!speech || !visible || !docked) return null;
  const metrics = getSpeechMetrics();

  return (
    <div className="fixed bottom-2 left-2 z-[100] max-w-xs rounded-md border border-border bg-surface/95 p-2 tabular-nums text-micro text-muted-foreground shadow-popover backdrop-blur">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">{t("speech.debugTitle")}</span>
        <button
          type="button"
          className="rounded px-1 text-muted-foreground hover:bg-elevated hover:text-foreground"
          aria-label={t("speech.debugHide")}
          title={t("speech.debugHideHint")}
          onClick={() => setVisible(false)}
        >
          ×
        </button>
      </div>
      <div>backend: {metrics.backend ?? "—"}</div>
      <div>device: {metrics.deviceLabel ?? "—"}</div>
      <div>model: {metrics.modelId}</div>
      <div>status: {speech.status}</div>
      <div>field: {speech.activeFieldId ?? "—"}</div>
      {metrics.lastFinalLatencyMs !== null && <div>Final latency: {metrics.lastFinalLatencyMs} ms</div>}
    </div>
  );
}
