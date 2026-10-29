

import { beforeEach, describe, expect, it } from "vitest";
import { appStores } from "@/stores/StoreProvider";
import { defaultStyle, type TemplatePage } from "@/types";

const PAGES: TemplatePage[] = [
  {
    page: 1,
    width: 595,
    height: 842,
    fields: [
      {
        id: "name",
        type: "text",
        x: 10,
        y: 10,
        width: 100,
        height: 20,
        style: defaultStyle(),
        required: false,
        multiline: false,
      },
    ],
  },
];

function open(access: "full" | "fill" | "view") {
  appStores().editor.getState().init({
    templateId: "tpl_1",
    documentId: "doc_1",
    currentVersion: 1,
    pages: PAGES,
    access,
  });
}

beforeEach(() => {
  open("full");
});

it("Rejects direct markup edits with fill access", () => {
  open("fill");
  const { setMode, setTool, updateField, deleteField } = appStores().editor.getState();
  expect(appStores().editor.getState().mode).toBe("fill");

  setMode("design");
  setTool("draw");
  updateField("name", { x: 400, source: { kind: "context", key: "a.b" } });
  deleteField("name");

  const state = appStores().editor.getState();
  expect(state.mode).toBe("fill");
  expect(state.tool).not.toBe("draw");
  expect(state.pages[0].fields).toHaveLength(1);
  expect(state.pages[0].fields[0].x).toBe(10);
  expect(state.pages[0].fields[0].source).toBeUndefined();
});

describe("full access", () => {
  it("Allows the full workflow", () => {
    appStores().editor.getState().setMode("design");
    expect(appStores().editor.getState().mode).toBe("design");

    appStores().editor.getState().updateField("name", { x: 400 });
    expect(appStores().editor.getState().pages[0].fields[0].x).toBe(400);

    appStores().editor.getState().deleteField("name");
    expect(appStores().editor.getState().pages[0].fields).toHaveLength(0);
  });
});
