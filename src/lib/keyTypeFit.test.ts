import { describe, expect, it } from "vitest";
import { betterFieldType } from "./keyTypeFit";
import type { ContextKey } from "@/sdk/context";
import type { FieldType, TemplateField } from "@/types";

const field = (type: FieldType): TemplateField =>
  ({ id: "f", type, x: 0, y: 0, width: 100, height: 20, style: {} }) as TemplateField;

const key = (type?: ContextKey["type"]): ContextKey => ({
  key: "client.x",
  kind: "client",
  label: "X",
  ...(type ? { type } : {}),
});

describe("Suggested field types", () => {
  it("offers a tick box for a yes-or-no", () => {
    expect(betterFieldType(field("text"), key("boolean"))).toBe("checkbox");
  });

  it("Suggests text for non-boolean data", () => {

    expect(betterFieldType(field("checkbox"), key("text"))).toBe("text");
    expect(betterFieldType(field("checkbox"), key())).toBe("text");
    expect(betterFieldType(field("checkbox"), key("date"))).toBe("date");
    expect(betterFieldType(field("checkbox"), key("multiline"))).toBe("multiline");
  });

  it("leaves a date on a printed line alone", () => {

    expect(betterFieldType(field("text"), key("date"))).toBeNull();
  });

  it("Skips compatible fields", () => {
    expect(betterFieldType(field("checkbox"), key("boolean"))).toBeNull();
    expect(betterFieldType(field("date"), key("date"))).toBeNull();
    expect(betterFieldType(field("multiline"), key("text"))).toBeNull();
    expect(betterFieldType(field("text"), key("number"))).toBeNull();
  });

  it("Skips unbound fields", () => {
    expect(betterFieldType(field("text"), null)).toBeNull();
  });
});
