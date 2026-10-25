

import { act, render } from "@testing-library/react";
import { appStores } from "@/stores/StoreProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateField } from "@/types";
import type { AudioCaptureService } from "../audio/AudioCaptureService";
import { FakeAudio, FakeWorker } from "../testing/fakes";
import { ParakeetSpeechEngine } from "../parakeet/ParakeetSpeechEngine";

const audio = new FakeAudio();
let engine: ParakeetSpeechEngine;

vi.stubGlobal(
  "Worker",
  class {
    constructor() {
      return new FakeWorker() as unknown as Worker;
    }
  },
);

vi.mock("../createSpeechEngine", () => ({
  createSpeechEngine: () => engine,
}));

const { FillSpeechProvider, useFillSpeech } = await import("./FillSpeechContext");
type Api = ReturnType<typeof useFillSpeech>;

const mk = (id: string): TemplateField => ({
  id,
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 20,
  style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
  required: false,
  multiline: false,
});
const fieldA = mk("field_a");
const fieldB = mk("field_b");

function renderProvider() {
  const ref: { current: Api | null } = { current: null };
  function Probe() {
    ref.current = useFillSpeech();
    return null;
  }
  render(
    <FillSpeechProvider>
      <Probe />
    </FillSpeechProvider>,
  );
  return ref;
}

async function settle(times = 12) {
  await act(async () => {
    for (let i = 0; i < times; i += 1) await Promise.resolve();
  });
}

async function clickField(id: string) {
  await act(async () => {
    appStores().editor.setState({ selectedFieldId: id } as never);
  });
  await settle();
}

async function answerFinal(text: string, sessionId?: string) {
  const worker = FakeWorker.last!;
  const asked = worker.sent.filter((m) => m.type === "final").map((m) => m.sessionId);
  expect(asked.length, "engine should have asked for a final before the worker answers")
    .toBeGreaterThan(0);
  await act(async () => {
    worker.final(text, sessionId ?? asked[asked.length - 1]);
  });
  await settle();
}

const values = () => appStores().fill.getState().values;

describe("Dictation field routing", () => {
  beforeEach(async () => {
    FakeWorker.reset();
    audio.recording = false;
    engine = new ParakeetSpeechEngine(
      { encoder: "e", decoder: "d", tokenizer: "t" },
      "/speech-model/parakeet.worker.js",
      audio as unknown as AudioCaptureService,
    );
    appStores().editor.setState({
      pages: [{ page: 1, width: 600, height: 800, fields: [fieldA, fieldB] }],
      selectedFieldId: "field_a",
    } as never);
    appStores().fill.setState({ values: {}, past: [], future: [] } as never);
  });

  async function start(ref: { current: Api | null }) {
    await act(async () => {
      await engine.initialize();
    });
    await act(async () => {
      await ref.current!.startRecording("field_a", fieldA);
    });
  }

  it("routes a phrase spoken after the switch to the new field", async () => {
    const ref = renderProvider();
    await start(ref);
    const first = FakeWorker.last!.session;

    await act(async () => {
      FakeWorker.last!.partial("first phrase");
    });
    expect(values()["field_a"]).toBe("first phrase");

    await clickField("field_b");
    await answerFinal("first phrase", first);

    await act(async () => {
      FakeWorker.last!.partial("second phrase");
    });

    expect(values()["field_a"]).toBe("first phrase");
    expect(values()["field_b"]).toBe("second phrase");
  });

  it("Keeps the latest field after rapid switches", async () => {
    const fieldC = mk("field_c");
    appStores().editor.setState({
      pages: [{ page: 1, width: 600, height: 800, fields: [fieldA, fieldB, fieldC] }],
    } as never);

    const ref = renderProvider();
    await start(ref);

    await act(async () => {
      appStores().editor.setState({ selectedFieldId: "field_b" } as never);
    });
    await settle(2);

    await clickField("field_c");

    await answerFinal("phrase A");
    const asked = () => FakeWorker.last!.sent.filter((m) => m.type === "final").length;
    if (asked() > 1) await answerFinal("");

    expect(ref.current!.activeFieldId).toBe("field_c");

    await act(async () => {
      FakeWorker.last!.partial("phrase for C");
    });
    expect(values()["field_c"]).toBe("phrase for C");
    expect(values()["field_b"]).toBeUndefined();
  });

  it("Ignores partial results from a previous field", async () => {
    const ref = renderProvider();
    await start(ref);
    const first = FakeWorker.last!.session;

    await act(async () => {
      FakeWorker.last!.partial("phrase A");
    });
    await clickField("field_b");

    await act(async () => {
      FakeWorker.last!.partial("phrase A, extended", first);
    });
    await answerFinal("phrase A", first);

    await act(async () => {
      FakeWorker.last!.partial("phrase B");
    });

    expect(values()["field_a"]).toBe("phrase A");
    expect(values()["field_b"]).toBe("phrase B");
  });
});
