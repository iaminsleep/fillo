

import { describe, expect, it } from "vitest";
import type { ContextSchema } from "./context";
import { listProblems, resolveProblems, schemaProblems } from "./validateContext";

const GOOD: ContextSchema = {
  kinds: [{ kind: "client", label: "Student" }],
  keys: [
    { key: "client.full_name", kind: "client", label: "FML" },
    { key: "client.note", kind: "client", label: "Note" },
  ],
};

describe("Schema validation", () => {
  it("Accepts a valid schema", () => {
    expect(schemaProblems(GOOD)).toEqual([]);
  });

  it("names a key listed twice", () => {
    const twice: ContextSchema = { ...GOOD, keys: [...GOOD.keys, GOOD.keys[0]] };
    expect(schemaProblems(twice).join(" ")).toContain("client.full_name");
  });

  it("names a key filed under a kind that does not exist", () => {
    const stray: ContextSchema = {
      ...GOOD,
      keys: [...GOOD.keys, { key: "case.number", kind: "case", label: "Number" }],
    };
    const said = schemaProblems(stray).join(" ");
    expect(said).toContain("case.number");
    expect(said).toContain("case");
  });

  it("Flags alias and key collisions", () => {

    const shadowed: ContextSchema = {
      ...GOOD,
      keys: [{ ...GOOD.keys[0], aliases: ["client.note"] }, GOOD.keys[1]],
    };
    expect(schemaProblems(shadowed).join(" ")).toContain("client.note");
  });
});

describe("Record page validation", () => {
  it("names a record of the wrong kind", () => {
    const said = listProblems("client", {
      items: [{ id: "c1", kind: "case", label: "Case" }],
    }).join(" ");
    expect(said).toContain("c1");
    expect(said).toContain("case");
  });

  it("Flags records without display text", () => {
    expect(
      listProblems("client", { items: [{ id: "c1", kind: "client", label: "" }] }).join(" "),
    ).toContain("label");
  });

  it("Flags repeated pagination cursors", () => {
    const said = listProblems("client", { items: [], cursor: "page2" }, "page2").join(" ");
    expect(said).toContain("cursor");
  });

  it("Accepts valid pages", () => {
    expect(listProblems("client", { items: [{ id: "c1", kind: "client", label: "Carter" }] })).toEqual([]);
  });
});

describe("Record validation", () => {
  it("names the record and the key the catalogue never listed", () => {
    const said = resolveProblems("client", "stu_7f3a", { "client.phone_number": "+7" }, GOOD).join(" ");
    expect(said).toContain("stu_7f3a");
    expect(said).toContain("client.phone_number");
  });

  it("accepts a key the catalogue lists as an alias", () => {
    const renamed: ContextSchema = {
      ...GOOD,
      keys: [{ ...GOOD.keys[0], aliases: ["client.name"] }],
    };
    expect(resolveProblems("client", "stu_7f3a", { "client.name": "Carter" }, renamed)).toEqual([]);
  });

  it("Skips checks without a schema", () => {
    expect(resolveProblems("client", "stu_7f3a", { anything: "x" }, null)).toEqual([]);
  });
});

describe("Date value validation", () => {
  const dated: ContextSchema = {
    kinds: [{ kind: "client", label: "Student" }],
    keys: [{ key: "client.birth_date", kind: "client", label: "Date of birth", type: "date" }],
  };

  it("Flags preformatted date values", () => {

    const said = resolveProblems("client", "stu_7f3a", { "client.birth_date": "14.03.2018" }, dated).join(" ");
    expect(said).toContain("client.birth_date");
    expect(said).toContain("2018-03-14");
  });

  it("Accepts ISO dates", () => {
    expect(resolveProblems("client", "stu_7f3a", { "client.birth_date": "2018-03-14" }, dated)).toEqual([]);
  });

  it("Ignores missing date values", () => {
    expect(resolveProblems("client", "stu_7f3a", { "client.birth_date": "" }, dated)).toEqual([]);
  });
});
