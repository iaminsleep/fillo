import type { TemplateField } from "@/types";

export class MissingRequiredFields extends Error {

  readonly key = "editor.fillRequired" as const;

  constructor(readonly fields: TemplateField[]) {

    super("editor.fillRequired");
    this.name = "MissingRequiredFields";
  }

  get labels(): string[] {
    return this.fields.map((field) => field.label || field.id);
  }
}
