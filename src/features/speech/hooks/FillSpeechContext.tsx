import { useReportError } from "@/sdk/reportError";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useEditorStore, useFillStore, useFillStoreApi } from "@/stores/StoreProvider";
import { useRootNode } from "@/sdk/instance";
import { useFillo } from "@/sdk/FilloProvider";
import { toast } from "sonner";
import { createSpeechEngine } from "../createSpeechEngine";
import { claimMicrophone, releaseMicrophone } from "../core/microphone";
import { CONTINUE_DICTATION_ON_NAVIGATE } from "../config";
import type { SpeechEngineStatus, SpeechResult, SpeechRuntimeBackend } from "../core/SpeechState";
import { useT } from "@/i18n";
import type { TemplateField } from "@/types";
import { captureCaretAnchor, composeFieldValue, type CaretAnchor } from "../utils/insertTranscript";
import { snapshotField } from "../core/SpeechSession";

interface FillSpeechContextValue {
  status: SpeechEngineStatus;
  loadProgress: number;
  backend: SpeechRuntimeBackend | null;
  isRecording: boolean;
  isProcessing: boolean;
  isLoadingModel: boolean;

  activeFieldId: string | null;

  beforeFieldNavigate: (nextFieldId?: string) => Promise<void>;
  startRecording: (fieldId: string, field: TemplateField) => Promise<void>;
  stopRecording: () => Promise<void>;
  toggleRecording: (fieldId: string, field: TemplateField) => Promise<void>;
}

const FillSpeechContext = createContext<FillSpeechContextValue | null>(null);

export function FillSpeechProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const fillo = useFillo();
  const reportError = useReportError();

  const engine = useMemo(() => createSpeechEngine(fillo), [fillo]);
  const setFillValue = useFillStore((s) => s.setValue);
  const requestCaret = useFillStore((s) => s.requestCaret);
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);

  const [status, setStatus] = useState<SpeechEngineStatus>(engine.getStatus());
  const [loadProgress, setLoadProgress] = useState(engine.getLoadProgress());
  const [backend, setBackend] = useState<SpeechRuntimeBackend | null>(engine.getBackend());
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);

  const acceptedSessionIdRef = useRef<string | null>(null);

  const waitedRef = useRef(false);
  const finalizeLockRef = useRef<Promise<void>>(Promise.resolve());

  const stopRef = useRef<() => Promise<void>>(async () => {});
  const releaseMic = useRef(() => stopRef.current()).current;

  const activeFieldIdRef = useRef<string | null>(null);

  const anchorRef = useRef<CaretAnchor | null>(null);

  const root = useRootNode();
  const fillStoreApi = useFillStoreApi();

  const anchorField = useCallback(
    (fieldId: string) => {
      const value = fillStoreApi.getState().values[fieldId] ?? "";
      anchorRef.current = captureCaretAnchor(root, fieldId, value);
      return anchorRef.current;
    },
    [root],
  );

  const setActiveField = useCallback((fieldId: string | null) => {
    activeFieldIdRef.current = fieldId;
    setActiveFieldId(fieldId);
  }, []);

  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const selectedFieldIdRef = useRef(selectedFieldId);
  selectedFieldIdRef.current = selectedFieldId;

  const findField = useCallback((fieldId: string | null): TemplateField | null => {
    if (!fieldId) return null;
    for (const page of pagesRef.current) {
      const found = page.fields.find((f) => f.id === fieldId);
      if (found) return found;
    }
    return null;
  }, []);
  const findFieldRef = useRef(findField);
  findFieldRef.current = findField;

  useEffect(() => {
    let wasLoading = engine.getStatus() === "loading-model";
    const unsubState = engine.onStateChange((s) => {

      if (wasLoading && s === "ready" && waitedRef.current) {
        toast.success(t("dictation.ready"));
        waitedRef.current = false;
      }
      wasLoading = s === "loading-model";
      setStatus(s);
      setLoadProgress(engine.getLoadProgress());
      setBackend(engine.getBackend());
    });

    const unsubPartial = engine.onPartialResult((partial) => {
      if (partial.isFinal) return;
      if (acceptedSessionIdRef.current !== partial.sessionId) return;
      const anchor = anchorRef.current;
      if (!anchor || anchor.fieldId !== partial.fieldId) return;
      const field = findFieldRef.current(partial.fieldId);
      if (!field) return;
      const composed = composeFieldValue(snapshotField(field), anchor, partial.text);
      setFillValue(partial.fieldId, composed.value, { skipHistory: true });
    });

    const unsubError = engine.onError((failure) => {
      toast.error(t(failure.key, failure.params));
      reportError(failure.cause ?? failure, { kind: "speech", code: failure.code });
    });

    const unsubProgress = engine.onLoadProgress?.((percent) => {
      setLoadProgress(percent);

      if (!waitedRef.current && percent > 0) {
        waitedRef.current = true;
        toast.info(t("dictation.modelDownloading"));
      }
    });

    return () => {
      unsubState();
      unsubPartial();
      unsubError();
      unsubProgress?.();
      acceptedSessionIdRef.current = null;

      releaseMicrophone(releaseMic);
      void engine.cancelAll();
    };
  }, [engine, releaseMic, setFillValue]);

  const applyResult = useCallback(
    (result: SpeechResult | null) => {
      if (!result) return;
      const anchor = anchorRef.current;
      const field = findFieldRef.current(result.fieldId);

      if (!anchor || anchor.fieldId !== result.fieldId || !field) {
        setFillValue(result.fieldId, result.text);
        return;
      }
      const composed = composeFieldValue(snapshotField(field), anchor, result.text);
      setFillValue(result.fieldId, composed.value);

      requestCaret(result.fieldId, composed.caret);
    },
    [findFieldRef, requestCaret, setFillValue],
  );

  const startRecording = useCallback(
    async (fieldId: string, field: TemplateField) => {
      try {
        if (!engine.isReady()) {

          waitedRef.current = true;
          if (engine.getStatus() !== "loading-model") toast.message(t("speech.preparing"));
        }

        await claimMicrophone(releaseMic);

        anchorField(fieldId);
        const session = await engine.startSession(fieldId, field);
        acceptedSessionIdRef.current = session.sessionId;
        setActiveField(session.fieldId);
      } catch {
        acceptedSessionIdRef.current = null;
        anchorRef.current = null;
        setActiveField(null);

      }
    },
    [anchorField, engine, releaseMic, setActiveField],
  );

  const stopRecording = useCallback(async () => {
    const sessionId = acceptedSessionIdRef.current ?? engine.getActiveSessionId();
    if (!sessionId) return;
    acceptedSessionIdRef.current = null;
    setActiveField(null);
    const result = await engine.finalizeSession(sessionId);
    applyResult(result);
    anchorRef.current = null;
    releaseMicrophone(releaseMic);
  }, [applyResult, engine, releaseMic, setActiveField]);

  stopRef.current = stopRecording;

  const finalizeForNavigate = useCallback(async (nextFieldId?: string) => {
    const sessionId = acceptedSessionIdRef.current ?? engine.getActiveSessionId();
    if (!sessionId) return;

    if (nextFieldId && activeFieldIdRef.current === nextFieldId) return;
    acceptedSessionIdRef.current = null;

    if (!CONTINUE_DICTATION_ON_NAVIGATE) {
      setActiveField(null);
      applyResult(await engine.finalizeSession(sessionId));
      return;
    }

    const nextField = findField(nextFieldId ?? null);

    if (!nextField || !nextFieldId) {
      setActiveField(null);
      applyResult(await engine.finalizeSession(sessionId));
      return;
    }

    const { result, session } = await engine.handoffSession(sessionId, nextFieldId, nextField);
    applyResult(result);

    if (session) {

      anchorField(session.fieldId);
      acceptedSessionIdRef.current = session.sessionId;
      setActiveField(session.fieldId);
    } else {
      anchorRef.current = null;
      setActiveField(null);
    }
  }, [anchorField, applyResult, engine, findField, setActiveField]);

  const beforeFieldNavigate = useCallback(
    async (nextFieldId?: string) => {
      let target = nextFieldId;

      for (let hop = 0; hop < 4; hop += 1) {

        const before = selectedFieldIdRef.current;

        finalizeLockRef.current = finalizeLockRef.current.then(() =>
          finalizeForNavigate(target),
        );
        await finalizeLockRef.current;

        const latest = selectedFieldIdRef.current;
        const userMovedOn = latest !== before;

        if (!activeFieldIdRef.current || !latest || !userMovedOn) break;
        if (latest === activeFieldIdRef.current) break;
        target = latest;
      }
    },
    [finalizeForNavigate],
  );

  useEffect(() => {
    if (!acceptedSessionIdRef.current) return;
    if (!selectedFieldId) return;
    if (activeFieldIdRef.current === selectedFieldId) return;
    void beforeFieldNavigate(selectedFieldId);
  }, [beforeFieldNavigate, selectedFieldId]);

  const toggleRecording = useCallback(
    async (fieldId: string, field: TemplateField) => {
      if (acceptedSessionIdRef.current || engine.getActiveSessionId()) {
        await stopRecording();
      } else {
        await startRecording(fieldId, field);
      }
    },
    [engine, startRecording, stopRecording],
  );

  const value = useMemo<FillSpeechContextValue>(
    () => ({
      status,
      loadProgress,
      backend,
      isRecording: status === "recording",
      isProcessing: status === "processing",
      isLoadingModel: status === "loading-model",
      activeFieldId,
      beforeFieldNavigate,
      startRecording,
      stopRecording,
      toggleRecording,
    }),
    [
      activeFieldId,
      backend,
      beforeFieldNavigate,
      loadProgress,
      startRecording,
      status,
      stopRecording,
      toggleRecording,
    ],
  );

  return <FillSpeechContext.Provider value={value}>{children}</FillSpeechContext.Provider>;
}

export function useFillSpeech(): FillSpeechContextValue {
  const ctx = useContext(FillSpeechContext);
  if (!ctx) {
    throw new Error("useFillSpeech must be used within FillSpeechProvider");
  }
  return ctx;
}

export function useFillSpeechOptional(): FillSpeechContextValue | null {
  return useContext(FillSpeechContext);
}
