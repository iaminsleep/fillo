

import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EditorStoresProvider, useFillStoreApi, useEditorStoreApi } from "@/stores/StoreProvider";
import type { SpeechEngineStatus, SpeechPartialResult } from "../core/SpeechState";
import type { TemplateField } from "@/types";

function makeEngine() {
  const state = new Set<(s: SpeechEngineStatus) => void>();
  const partial = new Set<(p: SpeechPartialResult) => void>();
  const errors = new Set<(e: unknown) => void>();
  let activeSessionId: string | null = null;

  return {
    cancelled: 0,
    startSession: vi.fn(async (fieldId: string) => {
      activeSessionId = `s-${fieldId}-${Math.random()}`;
      return { sessionId: activeSessionId, fieldId };
    }),
    finalizeSession: vi.fn(async () => null),
    handoffSession: vi.fn(async () => null),
    cancelAll: vi.fn(async function (this: { cancelled: number }) {
      this.cancelled += 1;
      activeSessionId = null;
    }),
    initialize: vi.fn(async () => {}),
    isReady: () => true,
    getStatus: () => "ready" as const,
    getLoadProgress: () => 100,
    getBackend: () => "local" as const,
    getModelId: () => "small",
    getActiveSessionId: () => activeSessionId,
    onStateChange: (cb: (s: SpeechEngineStatus) => void) => {
      state.add(cb);
      return () => state.delete(cb);
    },
    onPartialResult: (cb: (p: SpeechPartialResult) => void) => {
      partial.add(cb);
      return () => partial.delete(cb);
    },
    onError: (cb: (e: unknown) => void) => {
      errors.add(cb);
      return () => errors.delete(cb);
    },
    emitStatus: (s: SpeechEngineStatus) => state.forEach((cb) => cb(s)),
    emitPartial: (p: SpeechPartialResult) => partial.forEach((cb) => cb(p)),
  };
}

type Engine = ReturnType<typeof makeEngine>;
const engines: Engine[] = [];

vi.mock("../createSpeechEngine", () => ({
  createSpeechEngine: () => {
    const engine = makeEngine();
    engines.push(engine);
    return engine;
  },
  resetSpeechEngineFactoryForTests: () => {},
}));

const { FillSpeechProvider, useFillSpeech } = await import("./FillSpeechContext");

const field: TemplateField = {
  id: "field_a",
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
  required: false,
  multiline: false,
};

interface Editor {
  speech: ReturnType<typeof useFillSpeech> | null;
  values: () => Record<string, string>;
}

function mountTwo() {

  const editors: Editor[] = [];

  function Probe({ index }: { index: number }) {
    const speech = useFillSpeech();
    const fill = useFillStoreApi();
    const editor = useEditorStoreApi();
    editor.setState({
      pages: [{ page: 1, width: 600, height: 800, fields: [field] }],
      selectedFieldId: "field_a",
    } as never);
    editors[index] = { speech, values: () => fill.getState().values };
    return null;
  }

  function One({ index }: { index: number }) {
    return (
      <EditorStoresProvider>
        <FillSpeechProvider>
          <Probe index={index} />
        </FillSpeechProvider>
      </EditorStoresProvider>
    );
  }

  const view = render(
    <>
      <One index={0} />
      <One index={1} />
    </>,
  );
  return { editors, view };
}

beforeEach(async () => {
  engines.length = 0;
  const { resetMicrophoneForTests } = await import("../core/microphone");
  resetMicrophoneForTests();
});

describe("two editors with dictation", () => {
  it("keep a transcript in the editor it was spoken into", async () => {
    const { editors } = mountTwo();
    await act(async () => {
      await editors[0].speech?.startRecording("field_a", field);
    });

    const first = engines[0];
    await act(async () => {
      first.emitPartial({
        sessionId: first.getActiveSessionId()!,
        fieldId: "field_a",
        text: "Carter",
        isFinal: false,
      } as SpeechPartialResult);
      await Promise.resolve();
    });

    expect(editors[0].values()["field_a"]).toContain("Carter");
    expect(editors[1].values()["field_a"] ?? "").toBe("");
  });

  it("do not light up each other's indicator", async () => {
    const { editors } = mountTwo();
    await act(async () => {
      engines[0].emitStatus("recording");
      await Promise.resolve();
    });

    expect(editors[0].speech?.status).toBe("recording");
    expect(editors[1].speech?.status).not.toBe("recording");
  });

  it("do not cancel each other when one of them goes away", async () => {
    const { view } = mountTwo();
    const second = engines[1];
    await act(async () => {
      view.unmount();
      await Promise.resolve();
    });

    expect(second.cancelAll).toHaveBeenCalledTimes(1);
    expect(engines[0].cancelAll).toHaveBeenCalledTimes(1);
  });
});
