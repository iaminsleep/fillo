

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentStorage, FillDraftRecord } from "@/storage/DocumentStorage";
import { createFillStore, type FillStore } from "./fillStore";

let saved: FillDraftRecord | null = null;
let stored: FillDraftRecord | null = null;
let store: FillStore;

function storage(): DocumentStorage {
  return {
    saveFillDraft: async (draft: FillDraftRecord) => {
      saved = draft;
    },
    getFillDraft: async () => stored,
    removeFillDraft: async () => {},
  } as unknown as DocumentStorage;
}

beforeEach(() => {
  vi.useFakeTimers();
  saved = null;
  stored = null;
  store = createFillStore(storage());
  store.setState({ templateId: "tpl_1", version: 1 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Draft subjects", () => {
  it("Saves the subject with the draft", async () => {
    store.getState().setSubject("client", "stu_7", "James Carter");
    await store.getState().persist();

    expect(saved?.subjects).toEqual({ client: "stu_7" });
  });

  it("keeps the values out of the draft and the reference in", async () => {

    store.getState().setSubject("client", "stu_7", "James Carter");
    store.getState().applyContext({ name: "James Carter" });
    await store.getState().persist();

    expect(saved?.values.name).toBe("");
    expect(saved?.subjects).toEqual({ client: "stu_7" });
  });

  it("Omits record labels from persisted subjects", async () => {
    store.getState().setSubject("client", "stu_7", "James Carter");
    await store.getState().persist();

    expect(JSON.stringify(saved)).not.toContain("Carter");
  });

  it("Restores subjects after reload", async () => {
    stored = {
      templateId: "tpl_1",
      version: 1,
      values: {},
      fontOverride: "template",
      colorOverride: "template",
      subjects: { client: "stu_7" },
      updatedAt: Date.now(),
    };
    await store.getState().hydrate("tpl_1", 1, ["name"]);

    expect(store.getState().subjects).toEqual({ client: "stu_7" });
  });

  it("Clears the subject with the form", () => {
    store.getState().setSubject("client", "stu_7", "James Carter");
    store.getState().clearValues(["name"]);

    expect(store.getState().subjects).toEqual({});
    expect(store.getState().subjectLabels).toEqual({});
  });
});

describe("moving to another record", () => {
  const plan = (borrowed: string[], edited: { id: string; label: string; value: string }[]) => ({
    borrowed,
    edited,
  });

  it("Clears linked values without confirmation", () => {
    store.getState().applyContext({ name: "James Carter" });
    store.getState().switchSubject("client", "stu_8", "Maya Brooks", plan(["name"], []));

    expect(store.getState().values.name).toBe("");
    expect(store.getState().subjects).toEqual({ client: "stu_8" });
    expect(store.getState().pendingSwitch).toBeNull();
  });

  it("holds the switch back until the one question is answered", () => {
    store.getState().setValue("name", "J. Carter");
    const edited = [{ id: "name", label: "FML", value: "J. Carter" }];
    store.getState().switchSubject("client", "stu_8", "Maya Brooks", plan([], edited));

    expect(store.getState().subjects).toEqual({});
    expect(store.getState().values.name).toBe("J. Carter");

    store.getState().answerSwitch(false);
    expect(store.getState().subjects).toEqual({ client: "stu_8" });
    expect(store.getState().values.name).toBe("J. Carter");
  });

  it("empties the typed-in boxes too when that is the answer", () => {
    store.getState().setValue("name", "J. Carter");
    const edited = [{ id: "name", label: "FML", value: "J. Carter" }];
    store.getState().switchSubject("client", "stu_8", "Maya Brooks", plan([], edited));
    store.getState().answerSwitch(true);

    expect(store.getState().values.name).toBe("");
    expect(store.getState().subjects).toEqual({ client: "stu_8" });
  });

  it("Cancels confirmation when the original record returns", () => {
    store.getState().setSubject("client", "stu_7", "James Carter");
    store.getState().setValue("name", "J. Carter");
    const edited = [{ id: "name", label: "FML", value: "J. Carter" }];
    store.getState().switchSubject("client", "stu_8", null, plan([], edited));
    expect(store.getState().pendingSwitch).not.toBeNull();

    store.getState().switchSubject("client", "stu_7", null, plan([], edited));

    expect(store.getState().pendingSwitch).toBeNull();
    expect(store.getState().subjects).toEqual({ client: "stu_7" });
  });

  it("Clears stale labels when a record has only an ID", () => {

    store.getState().setSubject("client", "stu_7", "James Carter");
    store.getState().switchSubject("client", "stu_8", null, plan([], []));

    expect(store.getState().subjectLabels).toEqual({});
  });
});

describe("letting go of a borrowed value", () => {
  it("Skips undo history for record changes", () => {
    store.getState().applyContext({ name: "James Carter" });
    store.getState().releaseContext(["name"]);

    expect(store.getState().values.name).toBe("");
    expect(store.getState().canUndo()).toBe(false);
    expect(store.getState().contextFilled).not.toContain("name");
  });

  it("takes one Ctrl+Z when the operator had typed there", () => {
    store.getState().setValue("name", "J. Carter");
    store.getState().releaseContext(["name"]);
    expect(store.getState().values.name).toBe("");

    store.getState().undo();
    expect(store.getState().values.name).toBe("J. Carter");
  });

  it("puts one entry in the history for a whole release", () => {
    store.getState().setValue("name", "J. Carter");
    store.getState().setValue("note", "own text");
    const before = store.getState().past.length;

    store.getState().releaseContext(["name", "note"]);

    expect(store.getState().past.length).toBe(before + 1);
    store.getState().undo();
    expect(store.getState().values).toMatchObject({ name: "J. Carter", note: "own text" });
  });
});
