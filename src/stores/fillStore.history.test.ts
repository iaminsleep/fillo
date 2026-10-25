

import { beforeEach, describe, expect, it } from "vitest";
import { appStores } from "@/stores/StoreProvider";

const values = () => appStores().fill.getState().values;

function seed(initial: Record<string, string> = {}) {
  appStores().fill.setState({ values: { ...initial }, past: [], future: [] } as never);
}

beforeEach(() => seed());

describe("clearing the draft", () => {
  it("Undoes a fill edit", () => {
    seed({ name: "Carter", note: "two lines\nsecond" });

    appStores().fill.getState().clearValues(["name", "note"]);
    expect(values()).toEqual({ name: "", note: "" });

    appStores().fill.getState().undo();
    expect(values()).toEqual({ name: "Carter", note: "two lines\nsecond" });
  });

  it("Redoes a fill edit", () => {
    seed({ name: "Carter" });
    appStores().fill.getState().clearValues(["name"]);
    appStores().fill.getState().undo();

    appStores().fill.getState().redo();
    expect(values()).toEqual({ name: "" });
  });
});

describe("undo and redo of typing", () => {
  it("steps back one edit at a time", () => {
    seed();
    appStores().fill.getState().setValue("name", "Jo");
    appStores().fill.getState().setValue("name", "Carter");

    appStores().fill.getState().undo();
    expect(values().name).toBe("Jo");
    appStores().fill.getState().undo();
    expect(values().name ?? "").toBe("");
  });

  it("Reports available undo and redo", () => {
    seed({ name: "Carter" });
    expect(appStores().fill.getState().canUndo()).toBe(false);
    expect(appStores().fill.getState().canRedo()).toBe(false);

    appStores().fill.getState().clearValues(["name"]);
    expect(appStores().fill.getState().canUndo()).toBe(true);
    expect(appStores().fill.getState().canRedo()).toBe(false);

    appStores().fill.getState().undo();
    expect(appStores().fill.getState().canRedo()).toBe(true);
  });

  it("drops the redo trail once something new is typed", () => {
    seed({ name: "Carter" });
    appStores().fill.getState().clearValues(["name"]);
    appStores().fill.getState().undo();

    appStores().fill.getState().setValue("name", "Brooks");

    expect(appStores().fill.getState().canRedo()).toBe(false);
    expect(values().name).toBe("Brooks");
  });

  it("Ignores undo and redo at history limits", () => {
    seed({ name: "Carter" });
    appStores().fill.getState().undo();
    appStores().fill.getState().redo();
    expect(values()).toEqual({ name: "Carter" });
  });

  it("keeps history entries independent of later edits", () => {

    seed({ name: "Carter" });
    appStores().fill.getState().setValue("name", "Brooks");
    appStores().fill.getState().setValue("other", "text");

    appStores().fill.getState().undo();
    appStores().fill.getState().undo();
    expect(values().name).toBe("Carter");
  });
});

describe("saving the markup underneath", () => {
  it("does not throw away what was typed, or the way back to it", () => {

    seed({ name: "Carter" });
    appStores().fill.getState().setValue("name", "Brooks");

    appStores().fill.getState().resync(2, ["name"]);

    expect(values()).toEqual({ name: "Brooks" });
    expect(appStores().fill.getState().canUndo()).toBe(true);
    appStores().fill.getState().undo();
    expect(values()).toEqual({ name: "Carter" });
  });

  it("drops the value of a field that markup deleted", () => {
    seed({ name: "Carter", gone: "old" });

    appStores().fill.getState().resync(2, ["name"]);

    expect(values()).toEqual({ name: "Carter" });
  });

  it("Reuses the values object for no-op edits", () => {

    seed({ name: "Carter" });
    const before = values();

    appStores().fill.getState().resync(2, ["name"]);

    expect(values()).toBe(before);
    expect(appStores().fill.getState().version).toBe(2);
  });
});
