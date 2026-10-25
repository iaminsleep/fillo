import { beforeEach, describe, expect, it } from "vitest";
import { createEditorStore, type EditorStore } from "./editorStore";
import { createFillStore, type FillStore } from "./fillStore";
import { defaultFillo } from "@/sdk/FilloProvider";
import { storageFor } from "@/storage";
import { defaultStyle, type TemplateField, type TemplatePage } from "@/types";

const storage = storageFor(defaultFillo().config);

function field(id: string, x = 0): TemplateField {
  return { id, type: "text", x, y: 0, width: 100, height: 20, style: defaultStyle(), required: false, multiline: false };
}

function pages(): TemplatePage[] {
  return [
    { page: 1, width: 595, height: 842, fields: [field("a"), field("b", 200), field("c", 400)] },
    { page: 2, width: 595, height: 842, fields: [field("d")] },
  ];
}

describe("Field selection", () => {
  let editor: EditorStore;
  let fill: FillStore;

  beforeEach(() => {
    fill = createFillStore(storage);
    editor = createEditorStore(fill, storage);
    editor.getState().init({
      templateId: "tpl_1",
      documentId: "doc_1",
      currentVersion: 1,
      pages: pages(),
    });
  });

  it("names the one field when exactly one is picked", () => {
    editor.getState().selectField("a");
    expect(editor.getState().selectedIds).toEqual(["a"]);
    expect(editor.getState().selectedFieldId).toBe("a");
  });

  it("names no field once there are several", () => {
    editor.getState().selectField("a");
    editor.getState().toggleFieldSelection("b");
    expect(editor.getState().selectedIds).toEqual(["a", "b"]);

    expect(editor.getState().selectedFieldId).toBeNull();
  });

  it("takes a field back out, and names the one that is left", () => {
    editor.getState().selectFields(["a", "b"]);
    editor.getState().toggleFieldSelection("a");
    expect(editor.getState().selectedIds).toEqual(["b"]);
    expect(editor.getState().selectedFieldId).toBe("b");
  });

  it("Clears selection when no field is selected", () => {
    editor.getState().selectFields(["a", "b"]);
    editor.getState().selectField(null);
    expect(editor.getState().selectedIds).toEqual([]);
    expect(editor.getState().selectedFieldId).toBeNull();
  });
});

describe("editing several fields", () => {
  let editor: EditorStore;
  let fill: FillStore;

  beforeEach(() => {
    fill = createFillStore(storage);
    editor = createEditorStore(fill, storage);
    editor.getState().init({
      templateId: "tpl_1",
      documentId: "doc_1",
      currentVersion: 1,
      pages: pages(),
    });
  });

  const find = (id: string) =>
    editor
      .getState()
      .pages.flatMap((p) => p.fields)
      .find((f) => f.id === id);

  it("writes them all in one go", () => {
    editor.getState().pushHistory();
    editor.getState().updateFields({
      a: { style: { ...defaultStyle(), font_family: "arial" } },
      d: { style: { ...defaultStyle(), font_family: "arial" } },
    });
    expect(find("a")!.style.font_family).toBe("arial");
    expect(find("d")!.style.font_family).toBe("arial");

    expect(find("b")!.style.font_family).toBe(defaultStyle().font_family);
  });

  it("takes one entry in the history, not one per field", () => {
    const before = editor.getState().past.length;
    editor.getState().pushHistory();
    editor.getState().updateFields({ a: { label: "x" }, b: { label: "x" } });
    expect(editor.getState().past.length).toBe(before + 1);

    editor.getState().undo();
    expect(find("a")!.label).toBeUndefined();
    expect(find("b")!.label).toBeUndefined();
  });

  it("gives the whole selection back when an edit is undone", () => {
    editor.getState().selectFields(["a", "b"]);
    editor.getState().deleteFields(["a", "b"]);
    expect(editor.getState().selectedIds).toEqual([]);

    editor.getState().undo();
    expect(editor.getState().selectedIds).toEqual(["a", "b"]);
    expect(editor.getState().selectedFieldId).toBeNull();
  });

  it("deletes them all in one undoable step", () => {
    editor.getState().deleteFields(["a", "d"]);
    expect(find("a")).toBeUndefined();
    expect(find("d")).toBeUndefined();
    expect(find("b")).toBeDefined();

    editor.getState().undo();
    expect(find("a")).toBeDefined();
    expect(find("d")).toBeDefined();
  });

  it("Copies selected fields and preserves their values", () => {
    fill.getState().setValue("a", "Carter");
    editor.getState().duplicateFields(["a", "b"]);

    const ids = editor.getState().selectedIds;
    expect(ids).toEqual(["a_copy", "b_copy"]);
    expect(find("a_copy")!.x).toBe(find("a")!.x + 10);
    expect(fill.getState().values["a_copy"]).toBe("Carter");

    expect(fill.getState().values["b_copy"]).toBeUndefined();
  });

  it("copies a field twice without colliding on the id", () => {
    editor.getState().duplicateFields(["a"]);
    editor.getState().duplicateFields(["a"]);
    expect(find("a_copy")).toBeDefined();
    expect(find("a_copy_2")).toBeDefined();
  });
});

describe("without the right to design", () => {
  let editor: EditorStore;

  beforeEach(() => {
    editor = createEditorStore(createFillStore(storage), storage);
    editor.getState().init({
      templateId: "tpl_1",
      documentId: "doc_1",
      currentVersion: 1,
      pages: pages(),
      access: "fill",
    });
  });

  const find = (id: string) =>
    editor
      .getState()
      .pages.flatMap((p) => p.fields)
      .find((f) => f.id === id);

  it("refuses to edit several fields", () => {
    editor.getState().updateFields({ a: { label: "x" }, b: { label: "x" } });
    expect(find("a")!.label).toBeUndefined();
  });

  it("refuses to delete several fields", () => {
    editor.getState().deleteFields(["a", "b"]);
    expect(find("a")).toBeDefined();
  });

  it("refuses to duplicate several fields", () => {
    editor.getState().duplicateFields(["a", "b"]);
    expect(find("a_copy")).toBeUndefined();
  });
});
