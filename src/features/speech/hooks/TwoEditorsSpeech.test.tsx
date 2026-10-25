

import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EditorStoresProvider, useFillStoreApi, useEditorStoreApi } from "@/stores/StoreProvider";
import type { AudioCaptureService } from "../audio/AudioCaptureService";
import { FakeAudio, FakeWorker } from "../testing/fakes";
import { ParakeetSpeechEngine } from "../parakeet/ParakeetSpeechEngine";
import type { TemplateField } from "@/types";

const audios: FakeAudio[] = [];
const engines: ParakeetSpeechEngine[] = [];

vi.stubGlobal(
  "Worker",
  class {
    constructor() {
      return new FakeWorker() as unknown as Worker;
    }
  },
);

vi.mock("../createSpeechEngine", () => ({
  createSpeechEngine: () => {
    const audio = new FakeAudio();
    audios.push(audio);
    const engine = new ParakeetSpeechEngine(
      { encoder: "e", decoder: "d", tokenizer: "t" },
      "/speech-model/parakeet.worker.js",
      audio as unknown as AudioCaptureService,
    );
    engines.push(engine);
    return engine;
  },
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
  speech: ReturnType<typeof useFillSpeech>;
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

  render(
    <>
      <One index={0} />
      <One index={1} />
    </>,
  );
  return editors;
}

async function dictateIn(editor: Editor): Promise<FakeWorker> {
  const before = FakeWorker.built.length;
  let started!: Promise<void>;
  await act(async () => {
    started = editor.speech.startRecording("field_a", field);
    await waitFor(() => expect(FakeWorker.built.length).toBeGreaterThan(before));
    await started;
  });
  return FakeWorker.built.at(-1)!;
}

beforeEach(async () => {
  FakeWorker.reset();
  audios.length = 0;
  engines.length = 0;
  const { resetMicrophoneForTests } = await import("../core/microphone");
  resetMicrophoneForTests();
});

describe("two editors sharing one microphone", () => {
  it("Transfers microphone access and keeps prior text", async () => {
    const editors = mountTwo();

    const firstWorker = await dictateIn(editors[0]);
    expect(audios[0].isRecording).toBe(true);

    const second = dictateIn(editors[1]);
    await act(async () => {
      await waitFor(() =>
        expect(firstWorker.sent.some((m) => m.type === "final")).toBe(true),
      );
      firstWorker.final("Carter");
      await second;
    });

    expect(editors[0].values()["field_a"]).toContain("Carter");

    expect(audios[1].isRecording).toBe(true);
    expect(editors[1].values()["field_a"] ?? "").toBe("");
  });
});
