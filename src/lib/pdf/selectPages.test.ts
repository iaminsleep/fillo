import { PDFDocument } from "@cantoo/pdf-lib";
import { describe, expect, it } from "vitest";
import { OperationError } from "@/lib/operations/operationError";
import { selectPages } from "./selectPages";

async function numbered(count = 4): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < count; i += 1) doc.addPage([300 + i, 400]);
  return doc.save();
}

async function widths(raw: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(raw);
  return doc.getPages().map((p) => Math.round(p.getWidth()));
}

async function turns(raw: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(raw);
  return doc.getPages().map((p) => p.getRotation().angle);
}

describe("keeping and reordering pages", () => {
  it("leaves out what was not kept, in the order asked for", async () => {
    expect(await widths(await selectPages(await numbered(), [4, 1, 3]))).toEqual([303, 300, 302]);
  });

  it("keeps a page twice, which is how one is duplicated", async () => {
    expect(await widths(await selectPages(await numbered(), [2, 2, 3]))).toEqual([301, 301, 302]);
  });

  it("Rotates a copy independently", async () => {

    const duplicated = await selectPages(await numbered(), [1, 1, 2]);
    expect(await turns(await selectPages(duplicated, [1, 2, 3], [0, 90, 0]))).toEqual([0, 90, 0]);
  });

  it("Adds to the existing page rotation", async () => {
    const once = await selectPages(await numbered(2), [1, 2], [90, 0]);
    expect(await turns(await selectPages(once, [1, 2], [90, 0]))).toEqual([180, 0]);
  });
});

describe("Invalid requests", () => {
  const codeOf = async (run: Promise<unknown>) => {
    try {
      await run;
      return "no error";
    } catch (e) {
      return e instanceof OperationError ? e.code : String(e);
    }
  };

  it("Rejects empty selections and invalid page edits", async () => {

    expect(await codeOf(selectPages(await numbered(), []))).toBe("pages.none_kept");
    expect(await codeOf(selectPages(await numbered(), [5]))).toBe("pages.out_of_range");
    expect(await codeOf(selectPages(await numbered(), [0]))).toBe("pages.out_of_range");
    expect(await codeOf(selectPages(await numbered(), [1.5]))).toBe("pages.number_not_integer");
    expect(await codeOf(selectPages(await numbered(), [1], [90, 90]))).toBe("pages.rotation_count");
    expect(await codeOf(selectPages(await numbered(), [1], [45]))).toBe(
      "pages.rotation_not_quarter",
    );
  });
});
