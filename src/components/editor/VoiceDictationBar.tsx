import { useReportError } from "@/sdk/reportError";
import { Mic, MicOff } from "lucide-react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { useIsOurEvent } from "@/sdk/instance";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useFillSpeech } from "@/features/speech/hooks/FillSpeechContext";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useT, type Translate } from "@/i18n";

type DictationMode = "push" | "toggle";

function statusLabel(
  t: Translate,
  status: string,
  loadProgress: number,
  isRecording: boolean,
): string {
  if (status === "loading-model") {
    return loadProgress > 0
      ? t("dictation.downloadingModel", { percent: loadProgress })
      : t("dictation.connecting");
  }
  if (isRecording) return t("dictation.listening");
  if (status === "ready") return t("dictation.ready");
  if (status === "error") return t("dictation.error");
  return t("dictation.idle");
}

export function VoiceDictationBar({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const reportError = useReportError();
  const isOurEvent = useIsOurEvent();
  const mode = useEditorStore((s) => s.mode);
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const requestFocus = useFillStore((s) => s.requestFocus);

  const {
    status,
    loadProgress,
    isRecording,
    isProcessing,
    startRecording,
    stopRecording,
    toggleRecording,
  } = useFillSpeech();

  const [dictationMode, setDictationMode] = useState<DictationMode>("toggle");
  const pushKeyHeldRef = useRef(false);

  const field =
    selectedFieldId != null
      ? pages.flatMap((p) => p.fields).find((f) => f.id === selectedFieldId) ?? null
      : null;

  const ensureMic = useCallback(() => {
    if (!window.isSecureContext) {
      toast.error(t("dictation.needsHttps"));
      reportError(undefined, { kind: "speech", code: "speech.insecure_context" });
      return false;
    }
    if (typeof navigator.mediaDevices?.getUserMedia !== "function") {
      toast.error(t("dictation.micUnavailable"));
      reportError(undefined, { kind: "speech", code: "speech.mic_unavailable" });
      return false;
    }
    if (!selectedFieldId || !field) {
      toast.message(t("dictation.chooseFieldFirst"));
      return false;
    }
    return true;
  }, [field, reportError, selectedFieldId, t]);

  const handleStart = useCallback(async () => {
    if (!ensureMic() || !selectedFieldId || !field) return;
    requestFocus(selectedFieldId);
    await startRecording(selectedFieldId, field);
  }, [ensureMic, field, requestFocus, selectedFieldId, startRecording]);

  const handleStop = useCallback(async () => {
    await stopRecording();
  }, [stopRecording]);

  const handleToggle = useCallback(async () => {
    if (!ensureMic() || !selectedFieldId || !field) return;
    requestFocus(selectedFieldId);
    await toggleRecording(selectedFieldId, field);
  }, [ensureMic, field, requestFocus, selectedFieldId, toggleRecording]);

  useEffect(() => {
    if (mode !== "fill") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isOurEvent(e)) return;
      if (e.ctrlKey && e.code === "Space") {
        if (e.repeat) return;
        e.preventDefault();
        if (dictationMode === "push") {
          pushKeyHeldRef.current = true;
          if (!isRecording) void handleStart();
        } else {
          void handleToggle();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {

      if (e.code === "Space" && pushKeyHeldRef.current && dictationMode === "push") {
        pushKeyHeldRef.current = false;
        void handleStop();
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true } as EventListenerOptions);
      window.removeEventListener("keyup", onKeyUp, { capture: true } as EventListenerOptions);
    };
  }, [dictationMode, handleStart, handleStop, handleToggle, isOurEvent, isRecording, mode]);

  const handleStopRef = useRef(handleStop);
  handleStopRef.current = handleStop;
  useEffect(() => {
    return () => {
      void handleStopRef.current();
    };
  }, []);

  if (mode !== "fill") return null;

  const busy = isRecording || isProcessing;
  const label = statusLabel(t, status, loadProgress, isRecording);

  const modeLabel = dictationMode === "push" ? t("dictation.modePush") : t("dictation.modeToggle");
  const modeHint =
    dictationMode === "push"
      ? t("dictation.hintPush")
      : t("dictation.hintToggle");

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        size="icon-sm"
        variant={busy ? "selected" : "ghost"}
        className={cn(
          "shrink-0",

          isRecording && !isProcessing && "animate-pulse",
        )}
        aria-label={t("dictation.button")}
        aria-pressed={isRecording}
        data-no-drag
        tabIndex={-1}
        disabled={status === "loading-model"}
        onClick={() => {
          if (dictationMode === "toggle") void handleToggle();
        }}
        onPointerDown={(e) => {
          if (dictationMode !== "push") return;
          e.preventDefault();
          if (!isRecording) void handleStart();
        }}
        onPointerUp={() => {
          if (dictationMode !== "push") return;
          if (isRecording) void handleStop();
        }}
        onPointerCancel={() => {
          if (dictationMode !== "push") return;
          if (isRecording) void handleStop();
        }}
      >
        {busy ? <Mic className="size-3.5" /> : <MicOff className="size-3.5" />}
      </Button>

      <div className="min-w-0 flex-1">
        <span
          className={cn(
            "block wrap-anywhere text-micro leading-tight",
            status === "error"
              ? "text-destructive"
              : busy
                ? "font-medium text-accent-ink"
                : "text-muted-foreground",
          )}
          title={modeHint}
        >
          {label}
          {!compact && !busy && status !== "error" && (
            <span className="text-muted-foreground"> · {modeLabel}</span>
          )}
        </span>
        {status === "loading-model" && (

          <Progress className="mt-1 h-1" value={loadProgress > 0 ? loadProgress : undefined} />
        )}
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex shrink-0 items-center">
            <Switch
              checked={dictationMode === "toggle"}
              onCheckedChange={(checked) => setDictationMode(checked ? "toggle" : "push")}
              aria-label={t("dictation.modeLabel", { mode: modeLabel })}
              data-no-drag
            />
          </span>
        </TooltipTrigger>
        <TooltipContent>{modeHint}</TooltipContent>
      </Tooltip>
    </div>
  );
}
