

import { beforeEach, describe, expect, it, vi } from "vitest";
import { appStores } from "@/stores/StoreProvider";
import { withoutContextValues } from "@/stores/fillStore";
import { asProvider, type ContextRecord, type ContextSchema } from "./context";
import { boundFields, contextValuesForFields, keyFor, planSubjectSwitch } from "./contextValues";
import { defaultStyle, type FieldType, type TemplateField, type TemplatePage } from "@/types";

function field(id: string, key?: string, entity?: string): TemplateField {
  return {
    id,
    type: "text",
    x: 0,
    y: 0,
    width: 100,
    height: 20,
    style: defaultStyle(),
    required: false,
    multiline: false,
    ...(key ? { source: { kind: "context" as const, entity, key } } : {}),
  };
}

const pagesOf = (fields: TemplateField[]): TemplatePage[] => [
  { page: 1, width: 595, height: 842, fields },
];

const STUDENT: ContextRecord = {
  id: "e1",
  kind: "client",
  group: "Student",
  label: "James Carter",
  fields: [
    { key: "client.full_name", label: "FML", value: "James Carter" },
    { key: "client.birth_date", label: "Date of birth", value: "14.03.2020" },
    { key: "client.note", label: "Note", value: "" },
  ],
};

const SCHEMA: ContextSchema = {
  kinds: [{ kind: "client", label: "Student" }, { kind: "case" }],
  keys: [
    { key: "client.full_name", kind: "client", label: "FML" },
    { key: "client.note", kind: "client", label: "Note" },
    { key: "case.number", kind: "case", label: "Case number" },
  ],
};

describe("Record values", () => {
  it("fills the fields bound to its keys and no others", () => {
    const values = contextValuesForFields(
      [field("name", "client.full_name", "client"), field("free_text")],
      { client: { "client.full_name": "James Carter" } },
      SCHEMA,
    );
    expect(values).toEqual({ name: "James Carter" });
  });

  it("leaves the fields of a kind nobody resolved alone", () => {

    const values = contextValuesForFields(
      [field("number", "case.number", "case"), field("name", "client.full_name", "client")],
      { client: { "client.full_name": "James Carter" } },
      SCHEMA,
    );
    expect(values).toEqual({ name: "James Carter" });
  });

  it("places a binding written before kinds existed", () => {

    const values = contextValuesForFields(
      [field("name", "client.full_name")],
      { client: { "client.full_name": "James Carter" } },
      SCHEMA,
    );
    expect(values).toEqual({ name: "James Carter" });
  });

  it("follows an alias to the key that replaced it", () => {
    const renamed: ContextSchema = {
      kinds: [{ kind: "client" }],
      keys: [{ key: "client.name", kind: "client", label: "FML", aliases: ["client.full_name"] }],
    };
    const values = contextValuesForFields(
      [field("name", "client.full_name", "client")],
      { client: { "client.name": "James Carter" } },
      renamed,
    );
    expect(values).toEqual({ name: "James Carter" });
  });

  it("Scopes equal keys by record kind", () => {

    const twoKinds: ContextSchema = {
      kinds: [{ kind: "client" }, { kind: "parent" }],
      keys: [
        { key: "full_name", kind: "client", label: "Student name" },
        { key: "full_name", kind: "parent", label: "Parent name" },
      ],
    };
    const fields = [field("parentName", "full_name", "parent")];
    const out = contextValuesForFields(fields, { client: { full_name: "James Carter" } }, twoKinds);
    expect(out).toEqual({});
  });

  describe("Date fields", () => {

    const dated: ContextSchema = {
      kinds: [{ kind: "client" }],
      keys: [{ key: "client.birth_date", kind: "client", label: "Date of birth", type: "date" }],
    };
    const born = (type: FieldType) => ({
      ...field("born", "client.birth_date", "client"),
      type,
    });

    it("reaches a date box as ISO, which is what a date box holds", () => {
      const out = contextValuesForFields(
        [born("date")],
        { client: { "client.birth_date": "2018-03-14" } },
        dated,
      );
      expect(out).toEqual({ born: "2018-03-14" });
    });

    it("Keeps date text in a text field", () => {
      const out = contextValuesForFields(
        [born("text")],
        { client: { "client.birth_date": "2018-03-14" } },
        dated,
      );
      expect(out).toEqual({ born: "14.03.2018" });
    });

    it("Accepts non-ISO dates from hosts", () => {

      const out = contextValuesForFields(
        [born("date")],
        { client: { "client.birth_date": "14.03.2018" } },
        dated,
      );
      expect(out).toEqual({ born: "2018-03-14" });
    });
  });

  it("leaves a field alone when the record has no answer", () => {

    const values = contextValuesForFields(
      [field("diagnosis", "client.diagnosis", "client")],
      { client: {} },
      SCHEMA,
    );
    expect(values).toEqual({});
  });

  it("treats an empty string as no answer", () => {
    const values = contextValuesForFields(
      [field("note", "client.note", "client")],
      { client: { "client.note": "" } },
      SCHEMA,
    );
    expect(values).toEqual({});
  });
});

describe("Stale bindings", () => {
  it("Reports removed keys", () => {
    expect(keyFor(SCHEMA, { kind: "context", entity: "client", key: "client.gone" })).toBeNull();
  });

  it("Resolves bindings without a record kind", () => {
    expect(keyFor(SCHEMA, { kind: "context", key: "case.number" })?.kind).toBe("case");
  });
});

describe("Fields by record kind", () => {
  it("collects the ones bound to it, by binding or by catalogue", () => {
    const pages = pagesOf([
      field("name", "client.full_name", "client"),
      field("old", "client.note"),
      field("number", "case.number", "case"),
      field("free"),
    ]);
    expect(boundFields(pages, "client", SCHEMA).map((f) => f.id)).toEqual(["name", "old"]);
  });
});

describe("Record changes", () => {
  const pages = pagesOf([
    field("name", "client.full_name", "client"),
    field("note", "client.note", "client"),
    field("number", "case.number", "case"),
  ]);

  it("Separates linked values from manual edits", () => {
    const plan = planSubjectSwitch(
      pages,
      "client",
      SCHEMA,
      { name: "James Carter", note: "own text" },
      ["name"],
    );
    expect(plan.borrowed).toEqual(["name"]);
    expect(plan.edited).toEqual([{ id: "note", label: "note", value: "own text" }]);
  });

  it("does not touch another kind of record", () => {

    const plan = planSubjectSwitch(pages, "case", SCHEMA, { name: "Carter", number: "7" }, []);
    expect(plan.borrowed).toEqual([]);
    expect(plan.edited.map((f) => f.id)).toEqual(["number"]);
  });

  it("Refills empty fields without prompting", () => {
    const plan = planSubjectSwitch(pages, "client", SCHEMA, {}, []);
    expect(plan.borrowed).toEqual(["name", "note"]);
    expect(plan.edited).toEqual([]);
  });
});

describe("Static record provider", () => {
  it("Adapts record lists to providers", async () => {
    const provider = asProvider([STUDENT]);
    expect((await provider.list("client")).items[0].label).toBe("James Carter");
    expect(await provider.resolve("client", "e1")).toEqual({
      "client.full_name": "James Carter",
      "client.birth_date": "14.03.2020",
      "client.note": "",
    });
  });

  it("Exposes the schema before a record is selected", async () => {
    const schema = await asProvider([STUDENT]).schema();
    expect(schema.kinds).toEqual([{ kind: "client", label: "Student" }]);
    expect(schema.keys.map((key) => key.key)).toEqual([
      "client.full_name",
      "client.birth_date",
      "client.note",
    ]);
    expect(schema.keys[0].label).toBe("FML");
  });

  it("offers no living value as an example", async () => {

    const schema = await asProvider([STUDENT]).schema();
    expect(schema.keys.every((key) => key.example === undefined)).toBe(true);
  });

  it("answers for a record of another kind without throwing", async () => {
    expect(await asProvider([STUDENT]).resolve("case", "e1")).toEqual({});
  });

  it("answers for a record it does not have without throwing", async () => {
    expect(await asProvider([STUDENT]).resolve("client", "nobody")).toEqual({});
  });

  it("searches by what a person would type", async () => {
    const page = await asProvider([STUDENT]).list("client", { search: "carter" });
    expect(page.items).toHaveLength(1);
    expect((await asProvider([STUDENT]).list("client", { search: "brooks" })).items).toEqual([]);
  });

  it("Preserves a supplied context provider", () => {
    const mine = { schema: vi.fn(), list: vi.fn(), resolve: vi.fn() };
    expect(asProvider(mine)).toBe(mine);
  });
});

describe("applying it to the form", () => {
  beforeEach(() => {
    appStores().fill.setState({
      templateId: null,
      values: { name: "", diagnosis: "already written" },
      contextFilled: [],
      past: [],
      future: [],
    });
  });

  it("writes into an empty field", () => {
    appStores().fill.getState().applyContext({ name: "James Carter" });
    expect(appStores().fill.getState().values.name).toBe("James Carter");
  });

  it("Preserves manually entered values", () => {
    appStores().fill.getState().applyContext({ diagnosis: "from CRM" });
    expect(appStores().fill.getState().values.diagnosis).toBe("already written");
  });

  it("Skips undo history for loaded values", () => {
    appStores().fill.getState().applyContext({ name: "James Carter" });
    expect(appStores().fill.getState().canUndo()).toBe(false);
  });

  it("Clears link ownership after manual edits", () => {
    const store = appStores().fill.getState();
    store.applyContext({ name: "James Carter" });
    expect(appStores().fill.getState().contextFilled).toContain("name");

    appStores().fill.getState().setValue("name", "J. Carter");
    expect(appStores().fill.getState().contextFilled).not.toContain("name");
  });
});

describe("Draft persistence", () => {
  it("Persists manual values", () => {
    const kept = withoutContextValues({ note: "symptoms reported by the parent" }, []);
    expect(kept.note).toBe("symptoms reported by the parent");
  });

  it("empties what came from the host's records", () => {

    const kept = withoutContextValues({ name: "James Carter", note: "own text" }, ["name"]);
    expect(kept).toEqual({ name: "", note: "own text" });
  });

  it("does not touch the original object", () => {
    const values = { name: "James Carter" };
    withoutContextValues(values, ["name"]);
    expect(values.name).toBe("James Carter");
  });
});

describe("Record value types", () => {

  const box = (type: FieldType): TemplateField => ({
    ...field("f", "client.flag", "client"),
    type,
    multiline: type === "multiline",
  });

  const schema = (type?: "boolean" | "date" | "text"): ContextSchema => ({
    kinds: [{ kind: "client" }],
    keys: [{ key: "client.flag", kind: "client", label: "Consent", ...(type ? { type } : {}) }],
  });

  const WORDS = { yes: "Yes", no: "No" };
  const say = (given: string, type?: "boolean" | "date" | "text", into: FieldType = "text") =>
    contextValuesForFields([box(into)], { client: { "client.flag": given } }, schema(type), "ru", WORDS)
      .f;

  it("Formats boolean values for text fields", () => {

    expect(say("true", "boolean")).toBe("Yes");
    expect(say("false", "boolean")).toBe("No");
  });

  it("Accepts localized boolean values", () => {
    for (const yes of ["true", "1", "yes", "yes", "true", "ON"]) {
      expect(say(yes, "boolean")).toBe("Yes");
    }
    expect(say("no", "boolean")).toBe("No");
  });

  it("leaves the box alone when the record has no answer", () => {

    expect(say("", "boolean")).toBeUndefined();
  });

  it("Applies host data to checkboxes", () => {
    expect(say("true", "boolean", "checkbox")).toBe("true");
    expect(say("no", "boolean", "checkbox")).toBe("");
  });

  it("Fills checkboxes without schema type metadata", () => {

    expect(say("true", undefined, "checkbox")).toBe("true");
    expect(say("Carter", undefined, "checkbox")).toBe("");
  });

  it("does not change the type of the box it writes into", () => {

    const boxes = [box("text")];
    contextValuesForFields(boxes, { client: { "client.flag": "true" } }, schema("boolean"), "ru", WORDS);
    expect(boxes[0].type).toBe("text");
  });

  it("Preserves values without type metadata", () => {
    expect(say("14.03.2020")).toBe("14.03.2020");
    expect(say("42")).toBe("42");
  });
});
