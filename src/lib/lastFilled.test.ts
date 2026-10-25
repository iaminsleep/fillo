

import { describe, expect, it, vi } from "vitest";
import { CROSS_TEMPLATE_WINDOW_MS, MAX_CROSS_CANDIDATES, findCarryOffer } from "./lastFilled";
import type { DocumentStorage } from "@/storage/DocumentStorage";
import type { FieldType, TemplateField } from "@/types";

const NOW = new Date("2026-09-08T12:00:00.000Z");
const minutesAgo = (n: number) => new Date(NOW.getTime() - n * 60_000).toISOString();

function field(id: string, label: string | null, type: FieldType = "text"): TemplateField {
  return {
    id,
    type,
    label,
    x: 0,
    y: 0,
    width: 100,
    height: 18,
    style: { font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left" },
    required: false,
    multiline: false,
  } as TemplateField;
}

interface Built {
  id: string;
  template_id: string;
  template_version?: number;
  created_at: string;
  template_name: string;
  values: Record<string, string>;
}

const getTemplate = vi.fn();
let storage: DocumentStorage;

function withHistory(built: Built[], templates: Record<string, TemplateField[]> = {}) {
  getTemplate.mockReset();
  getTemplate.mockImplementation(async (id: string) => {
    const fields = templates[id];
    if (!fields) throw new Error("errors.templateNotFound");
    return { content: { pages: [{ page: 1, width: 595, height: 842, fields }] } };
  });
  storage = {
    listGeneratedDocuments: async () =>
      built.map((b) => ({ template_version: 1, document_id: "doc", filename: "f.pdf", ...b })),
    getTemplate,
  } as unknown as DocumentStorage;
}

describe("Reuse within a template", () => {
  const fields = [field("name", "FML"), field("school", "School"), field("note", "Assessment")];
  const previous = { name: "Anna Carter", school: "School 12", note: "Produced the R sound" };

  it("Offers values for empty fields", async () => {
    withHistory([{ id: "r1", template_id: "tpl", created_at: minutesAgo(5), template_name: "Record", values: previous }]);
    const offer = await findCarryOffer(storage, "tpl", fields, {}, NOW);
    expect(offer?.fromDocument).toBeNull();
    expect(offer?.pairs.map((p) => p.targetId)).toEqual(["name", "school", "note"]);
  });

  it("Skips manually filled fields", async () => {
    withHistory([{ id: "r1", template_id: "tpl", created_at: minutesAgo(5), template_name: "Record", values: previous }]);
    const offer = await findCarryOffer(storage, "tpl", fields, { note: "Consistent use of the R sound" }, NOW);
    expect(offer?.pairs.map((p) => p.targetId)).toEqual(["name", "school"]);
  });

  it("treats whitespace as empty, not as typing", async () => {
    withHistory([{ id: "r1", template_id: "tpl", created_at: minutesAgo(5), template_name: "Record", values: previous }]);
    const offer = await findCarryOffer(storage, "tpl", fields, { name: "  " }, NOW);
    expect(offer?.pairs.some((p) => p.targetId === "name")).toBe(true);
  });

  it("skips a previous value that was itself blank", async () => {
    withHistory([
      { id: "r1", template_id: "tpl", created_at: minutesAgo(5), template_name: "Record", values: { name: "Anna", school: "   " } },
    ]);
    const offer = await findCarryOffer(storage, "tpl", fields, {}, NOW);
    expect(offer?.pairs.map((p) => p.targetId)).toEqual(["name"]);
  });

  it("ignores values for fields the template no longer has", async () => {
    withHistory([
      { id: "r1", template_id: "tpl", created_at: minutesAgo(5), template_name: "Record", values: { ...previous, gone: "old field" } },
    ]);
    const offer = await findCarryOffer(storage, "tpl", fields, {}, NOW);
    expect(offer?.pairs.some((p) => p.targetId === "gone")).toBe(false);
  });

  it("Skips forms with no empty fields", async () => {
    withHistory([{ id: "r1", template_id: "tpl", created_at: minutesAgo(5), template_name: "Record", values: previous }]);
    expect(await findCarryOffer(storage, "tpl", fields, previous, NOW)).toBeNull();
  });

  it("Finds past values within the reuse window", async () => {
    withHistory([
      { id: "r1", template_id: "tpl", created_at: minutesAgo(60 * 24 * 14), template_name: "Record", values: previous },
    ]);
    expect((await findCarryOffer(storage, "tpl", fields, {}, NOW))?.pairs).toHaveLength(3);
  });
});

describe("Reuse across templates", () => {
  const target = [field("t_fio", "First, middle, last")];
  const sourceFields = [field("s_fio", "FML")];

  it("Includes the source document", async () => {
    withHistory(
      [{ id: "r1", template_id: "other", created_at: minutesAgo(5), template_name: "Speech record", values: { s_fio: "Anna Carter" } }],
      { other: sourceFields },
    );
    const offer = await findCarryOffer(storage, "tpl", target, {}, NOW);
    expect(offer?.fromDocument).toBe("Speech record");
    expect(offer?.pairs).toEqual([
      { targetId: "t_fio", sourceId: "s_fio", label: "First, middle, last", value: "Anna Carter" },
    ]);
  });

  it("Skips history outside the reuse window", async () => {
    const past = new Date(NOW.getTime() - CROSS_TEMPLATE_WINDOW_MS - 60_000).toISOString();
    withHistory(
      [{ id: "r1", template_id: "other", created_at: past, template_name: "Speech record", values: { s_fio: "Anna Carter" } }],
      { other: sourceFields },
    );
    expect(await findCarryOffer(storage, "tpl", target, {}, NOW)).toBeNull();
  });

  it("Prefers the newest matching document", async () => {
    withHistory(
      [
        { id: "r1", template_id: "other", created_at: minutesAgo(5), template_name: "Speech record", values: { s_fio: "Anna Carter" } },
        { id: "r2", template_id: "tpl", created_at: minutesAgo(60 * 24 * 14), template_name: "Consent", values: { t_fio: "Peter Brooks" } },
      ],
      { other: sourceFields },
    );
    expect((await findCarryOffer(storage, "tpl", target, {}, NOW))?.fromDocument).toBe("Speech record");
  });

  it("steps over a template that has been deleted since", async () => {
    withHistory(
      [
        { id: "r1", template_id: "gone", created_at: minutesAgo(2), template_name: "Removed", values: { x: "irrelevant" } },
        { id: "r2", template_id: "other", created_at: minutesAgo(5), template_name: "Speech record", values: { s_fio: "Anna Carter" } },
      ],
      { other: sourceFields },
    );
    expect((await findCarryOffer(storage, "tpl", target, {}, NOW))?.fromDocument).toBe("Speech record");
  });

  it("reads no more templates than it promised to", async () => {
    const many = Array.from({ length: 8 }, (_, i) => ({
      id: `r${i}`,
      template_id: `t${i}`,
      created_at: minutesAgo(i + 1),
      template_name: `Form ${i}`,
      values: { x: "nothing to match" },
    }));
    withHistory(many, {});
    await findCarryOffer(storage, "tpl", target, {}, NOW);
    expect(getTemplate).toHaveBeenCalledTimes(MAX_CROSS_CANDIDATES);
  });

  it("ignores documents built before values were recorded", async () => {
    withHistory([
      { id: "r1", template_id: "other", created_at: minutesAgo(5), template_name: "Old", values: {} },
    ], { other: sourceFields });
    expect(await findCarryOffer(storage, "tpl", target, {}, NOW)).toBeNull();
  });

  it("Returns no offer without history", async () => {
    withHistory([]);
    expect(await findCarryOffer(storage, "tpl", target, {}, NOW)).toBeNull();
  });
});
