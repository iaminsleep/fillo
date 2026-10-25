

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { relative, sourceFiles } from "@/testing/sources";
import { defaultFillo } from "@/sdk/FilloProvider";
import { storageFor } from "@/storage";
import { appStores, createEditorStores } from "./StoreProvider";
import { defaultStyle, type TemplatePage } from "@/types";

const storage = storageFor(defaultFillo().config);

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

describe("two editors", () => {
  it("hold different documents", () => {
    const a = createEditorStores(storage);
    const b = createEditorStores(storage);

    a.editor.getState().init({
      templateId: "tpl_a",
      documentId: "doc_a",
      currentVersion: 1,
      pages: PAGES,
    });

    expect(a.editor.getState().templateId).toBe("tpl_a");
    expect(b.editor.getState().templateId).toBeNull();
  });

  it("hold different values", () => {
    const a = createEditorStores(storage);
    const b = createEditorStores(storage);

    a.fill.getState().setValue("name", "Carter");

    expect(a.fill.getState().values.name).toBe("Carter");
    expect(b.fill.getState().values.name).toBeUndefined();
  });

  it("keep their markup and their values paired", () => {

    const a = createEditorStores(storage);
    const b = createEditorStores(storage);
    a.editor.getState().init({
      templateId: "tpl_a",
      documentId: "doc_a",
      currentVersion: 1,
      pages: PAGES,
    });
    a.fill.getState().setValue("name", "Carter");
    a.editor.getState().duplicateField("name");

    const copied = a.editor
      .getState()
      .pages[0].fields.find((f) => f.id !== "name");
    expect(copied).toBeDefined();
    expect(a.fill.getState().values[copied!.id]).toBe("Carter");
    expect(Object.keys(b.fill.getState().values)).toHaveLength(0);
  });
});

describe("two editors on one page", () => {
  it("fill for two different people", () => {

    const a = createEditorStores(storage);
    const b = createEditorStores(storage);

    a.fill.getState().setSubject("client", "stu_1", "Carter");
    b.fill.getState().setSubject("client", "stu_2", "Brooks");

    expect(a.fill.getState().subjects).toEqual({ client: "stu_1" });
    expect(b.fill.getState().subjects).toEqual({ client: "stu_2" });
  });
});

describe("Standalone stores", () => {
  it("Provides stores for standalone screens", () => {
    expect(appStores().editor).toBe(appStores().editor);
  });

  it("Keeps global stores out of the application", () => {
    const offenders = sourceFiles()
      .filter((path) => !path.endsWith("StoreProvider.tsx"))
      .filter((path) => readFileSync(path, "utf8").includes("appStores("))
      .map((path) => relative(path));
    expect(offenders).toEqual([]);
  });
});
