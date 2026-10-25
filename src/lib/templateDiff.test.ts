import { describe, expect, it } from "vitest";
import { diffTemplates } from "@/lib/templateDiff";
import type { TemplateDocument } from "@/types";

const base: TemplateDocument = {
  schema_version: 1,
  template_id: "tpl_1",
  version: 1,
  document_id: "doc_1",
  pages: [
    {
      page: 1,
      width: 100,
      height: 100,
      fields: [
        {
          id: "f1",
          type: "text",
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          style: {
            font_family: "arial",
            font_size: 12,
            font_weight: "normal",
            align: "left",
          },
          required: false,
          multiline: false,
        },
      ],
    },
  ],
};

describe("diffTemplates", () => {
  it("detects added fields", () => {
    const b = structuredClone(base);
    b.pages[0].fields.push({
      ...b.pages[0].fields[0],
      id: "f2",
    });
    const { changes } = diffTemplates(base, b);
    expect(changes.fields_added).toBe(1);
  });

  it("detects moved fields", () => {
    const b = structuredClone(base);
    b.pages[0].fields[0].x = 50;
    const { changes, fields } = diffTemplates(base, b);
    expect(changes.fields_moved).toBe(1);
    expect(fields[0].changes).toContain("moved");
  });
});
