import { act, render } from "@testing-library/react";
import { appStores } from "@/stores/StoreProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateField } from "@/types";

const engine = {
  activeSessionId: null as string | null,
  startSession: vi.fn(),
  finalizeSession: vi.fn(async () => null),
  handoffSession: vi.fn(),
  cancelAll: vi.fn(async () => {}),
  initialize: vi.fn(async () => {}),
  isReady: () => true,
  getStatus: () => "ready" as const,
  getLoadProgress: () => 100,
  getBackend: () => "local" as const,
  getModelId: () => "small",
  getActiveSessionId: () => engine.activeSessionId,
  onStateChange: () => () => {},
  onPartialResult: () => () => {},
  onError: () => () => {},
};

vi.mock("../createSpeechEngine", () => ({
  createSpeechEngine: () => engine,
}));

const { FillSpeechProvider, useFillSpeech } = await import("./FillSpeechContext");

type Api = ReturnType<typeof useFillSpeech>;

const field = (id: string): TemplateField => ({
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
const fieldA = field("field_a");
const fieldB = field("field_b");

function renderProvider() {
  const ref: { current: Api | null } = { current: null };
  function Probe() {
    ref.current = useFillSpeech();
    return null;
  }
  const utils = render(
    <FillSpeechProvider>
      <Probe />
    </FillSpeechProvider>,
  );
  return { ref, ...utils };
}

async function selectField(id: string) {
  await act(async () => {
    appStores().editor.setState({ selectedFieldId: id } as never);
    await Promise.resolve();
  });
}

describe("FillSpeechProvider — dictation follows the selected field", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    engine.activeSessionId = null;
    appStores().editor.setState({
      pages: [{ page: 1, width: 600, height: 800, fields: [fieldA, fieldB] }],
      selectedFieldId: "field_a",
    } as never);
    appStores().fill.setState({ values: {}, past: [], future: [] } as never);

    engine.startSession.mockImplementation(async (fieldId: string) => {
      engine.activeSessionId = `s-${fieldId}`;
      return { sessionId: `s-${fieldId}`, fieldId, epoch: 1 };
    });
    engine.handoffSession.mockImplementation(async (_id: string, nextFieldId: string) => {
      engine.activeSessionId = `s-${nextFieldId}`;
      return {
        result: { sessionId: "s-field_a", fieldId: "field_a", text: "first field" },
        session: { sessionId: `s-${nextFieldId}`, fieldId: nextFieldId, epoch: 2 },
      };
    });
  });

  it("re-binds to the new field when selection moves by a click", async () => {
    const { ref } = renderProvider();
    await act(async () => {
      await ref.current!.startRecording("field_a", fieldA);
    });
    expect(ref.current!.activeFieldId).toBe("field_a");

    await selectField("field_b");

    expect(engine.handoffSession).toHaveBeenCalledTimes(1);
    expect(engine.handoffSession.mock.calls[0][1]).toBe("field_b");
    expect(ref.current!.activeFieldId).toBe("field_b");
  });

  it("commits the finished phrase to the field being left", async () => {
    const { ref } = renderProvider();
    await act(async () => {
      await ref.current!.startRecording("field_a", fieldA);
    });
    await selectField("field_b");

    expect(appStores().fill.getState().values["field_a"]).toBe("first field");
    expect(appStores().fill.getState().values["field_b"]).toBeUndefined();
  });

  it("Skips handoff without an active session", async () => {
    renderProvider();
    await selectField("field_b");
    expect(engine.handoffSession).not.toHaveBeenCalled();
  });

  it("Avoids duplicate handoffs", async () => {
    const { ref } = renderProvider();
    await act(async () => {
      await ref.current!.startRecording("field_a", fieldA);
    });

    await act(async () => {
      await ref.current!.beforeFieldNavigate("field_b");
    });
    await selectField("field_b");

    expect(engine.handoffSession).toHaveBeenCalledTimes(1);
  });

  it("follows the selection across several fields in a row", async () => {
    const fieldC = field("field_c");
    appStores().editor.setState({
      pages: [{ page: 1, width: 600, height: 800, fields: [fieldA, fieldB, fieldC] }],
    } as never);

    const { ref } = renderProvider();
    await act(async () => {
      await ref.current!.startRecording("field_a", fieldA);
    });
    await selectField("field_b");
    await selectField("field_c");

    expect(engine.handoffSession.mock.calls.map((c) => c[1])).toEqual(["field_b", "field_c"]);
    expect(ref.current!.activeFieldId).toBe("field_c");
  });
});
