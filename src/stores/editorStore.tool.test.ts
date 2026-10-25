import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditorStore } from "./editorStore";
import { createFillStore } from "./fillStore";
import { defaultFillo } from "@/sdk/FilloProvider";
import { storageFor } from "@/storage";

function toolAfterReset(coarse: boolean): string {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: coarse && query.includes("coarse"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const storage = storageFor(defaultFillo().config);
  const store = createEditorStore(createFillStore(storage), storage);
  store.getState().init({ templateId: "tpl_1", documentId: "doc_1", currentVersion: 1, pages: [] });
  return store.getState().tool;
}

afterEach(() => vi.unstubAllGlobals());

describe("Default editor tool", () => {
  it("Uses drawing for mouse input", () => {
    expect(toolAfterReset(false)).toBe("draw");
  });

  it("Uses selection for touch input", () => {

    expect(toolAfterReset(true)).toBe("select");
  });
});
