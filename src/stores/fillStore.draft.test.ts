

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentStorage } from "@/storage/DocumentStorage";
import { createFillStore, type FillStore } from "./fillStore";

let writes = 0;
let store: FillStore;

function draftsOnly(save: () => Promise<void>): DocumentStorage {
  return { saveFillDraft: save } as unknown as DocumentStorage;
}

beforeEach(() => {
  vi.useFakeTimers();
  writes = 0;
  store = createFillStore(
    draftsOnly(async () => {
      writes += 1;
    }),
  );
  store.setState({ templateId: "tpl_1", version: 1 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("typing", () => {
  it("writes once for a burst of keystrokes", () => {
    for (const text of ["J", "Jo", "Joh", "John"]) {
      store.getState().setValue("name", text);
    }
    expect(writes).toBe(0);

    vi.advanceTimersByTime(1000);
    expect(writes).toBe(1);
  });

  it("keeps writing while the operator keeps typing", () => {
    store.getState().setValue("name", "J");
    vi.advanceTimersByTime(1000);
    store.getState().setValue("name", "Jo");
    vi.advanceTimersByTime(1000);
    expect(writes).toBe(2);
  });

  it("writes at once when the typing moves to another field", () => {
    store.getState().setValue("name", "Carter");
    store.getState().setValue("note", "two");
    expect(writes).toBe(1);
  });
});

describe("everything else", () => {
  it("writes without waiting", () => {
    store.getState().setColorOverride("blue");
    expect(writes).toBe(1);
  });

  it("takes the pending keystrokes with it", async () => {
    store.getState().setValue("name", "Carter");
    await store.getState().persist();
    expect(writes).toBe(1);

    vi.advanceTimersByTime(5000);
    expect(writes).toBe(1);
  });
});

describe("Draft write errors", () => {
  it("Keeps track of save failures", async () => {
    let refuse = true;
    const s = createFillStore(
      draftsOnly(async () => {
        if (refuse) throw new Error("offline");
        writes += 1;
      }),
    );
    s.setState({ templateId: "tpl_1", version: 1 });

    s.getState().setColorOverride("blue");
    await Promise.resolve();
    expect(s.getState().saveFailed).not.toBeNull();

    refuse = false;
    await s.getState().persist();
    expect(s.getState().saveFailed).toBeNull();
  });

  it("does not become an unhandled rejection", async () => {
    const s = createFillStore(
      draftsOnly(async () => {
        throw new Error("offline");
      }),
    );
    s.setState({ templateId: "tpl_1", version: 1 });

    s.getState().setValue("name", "Carter");
    vi.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(s.getState().saveFailed).not.toBeNull();
  });
});
