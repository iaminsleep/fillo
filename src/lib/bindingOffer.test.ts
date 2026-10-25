import { describe, expect, it } from "vitest";
import type { ContextKey } from "@/sdk/context";
import { defaultStyle, type FieldType, type TemplateField } from "@/types";
import { proposeBindings } from "./bindingOffer";

function field(id: string, label: string | null, type: FieldType = "text"): TemplateField {
  return {
    id,
    type,
    label,
    x: 0,
    y: 0,
    width: 100,
    height: 20,
    style: defaultStyle(),
    required: false,
    multiline: false,
  };
}

const key = (over: Partial<ContextKey> = {}): ContextKey => ({
  key: "client.full_name",
  kind: "client",
  label: "FML",
  ...over,
});

describe("Binding suggestions", () => {
  it("matches a caption to the key called the same thing", () => {
    const found = proposeBindings([field("name", "FML")], [key()]);
    expect(found).toEqual([
      { fieldId: "name", fieldLabel: "FML", entity: "client", key: "client.full_name", keyLabel: "FML" },
    ]);
  });

  it("reads an abbreviation the way carrying a filling does", () => {
    const found = proposeBindings(
      [field("name", "First middle last")],
      [key({ label: "FML" })],
    );
    expect(found).toHaveLength(1);
  });

  it("Skips duplicate field labels", () => {

    const found = proposeBindings([field("a", "FML"), field("b", "FML")], [key()]);
    expect(found).toEqual([]);
  });

  it("Skips duplicate host keys", () => {
    const found = proposeBindings(
      [field("name", "FML")],
      [key(), key({ key: "parent.full_name", kind: "parent" })],
    );
    expect(found).toEqual([]);
  });

  it("never offers for a signature or a tick", () => {
    expect(proposeBindings([field("sign", "FML", "signature")], [key()])).toEqual([]);
    expect(proposeBindings([field("agree", "FML", "checkbox")], [key()])).toEqual([]);
  });

  it("Matches date keys only to date fields", () => {
    const born = key({ key: "client.birth_date", label: "Date of birth", type: "date" });
    expect(proposeBindings([field("born", "Date of birth")], [born])).toEqual([]);
    expect(proposeBindings([field("born", "Date of birth", "date")], [born])).toHaveLength(1);
    expect(proposeBindings([field("born", "FML", "date")], [key()])).toEqual([]);
  });

  it("Skips linked fields", () => {
    const bound = { ...field("name", "FML"), source: { kind: "context" as const, key: "x" } };
    expect(proposeBindings([bound], [key()])).toEqual([]);
  });

  it("Skips short labels", () => {

    expect(proposeBindings([field("a", "J")], [key({ label: "J" })])).toEqual([]);
  });
});
