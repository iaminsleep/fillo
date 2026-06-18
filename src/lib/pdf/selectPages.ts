import { degrees, PDFDocument } from "@cantoo/pdf-lib";
import { OperationError } from "@/lib/operations/operationError";

const MAX_KEPT_PAGES = 2000;

export async function selectPages(
  raw: Uint8Array,
  keep: number[],
  rotate?: number[] | null,
): Promise<Uint8Array> {
  if (keep.length === 0) {
    throw new OperationError("pages.none_kept", "At least one page must be kept");
  }
  if (keep.length > MAX_KEPT_PAGES) {
    throw new OperationError("pages.invalid_request", `At most ${MAX_KEPT_PAGES} pages`, {
      limit: MAX_KEPT_PAGES,
    });
  }
  if (rotate && rotate.length !== keep.length) {
    throw new OperationError("pages.rotation_count", "A rotation must be given for every kept page");
  }

  const source = await PDFDocument.load(raw);
  const count = source.getPageCount();
  for (const page of keep) {
    if (!Number.isInteger(page)) {
      throw new OperationError("pages.number_not_integer", `Page number must be an integer: ${page}`, {
        page: String(page),
      });
    }
    if (page < 1 || page > count) {
      throw new OperationError(
        "pages.out_of_range",
        `The document has no page ${page} (it has ${count})`,
        { page, count },
      );
    }
  }
  for (const turn of rotate ?? []) {
    if (!Number.isInteger(turn)) {
      throw new OperationError("pages.rotation_not_integer", `Rotation must be an integer: ${turn}`, {
        turn: String(turn),
      });
    }
    if (turn % 90 !== 0) {
      throw new OperationError(
        "pages.rotation_not_quarter",
        `Rotation must be a multiple of 90: ${turn}`,
        { turn },
      );
    }
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    source,
    keep.map((page) => page - 1),
  );
  for (const [index, page] of copied.entries()) {
    const turn = rotate?.[index] ?? 0;
    if (turn % 360 !== 0) {
      page.setRotation(degrees((page.getRotation().angle + turn) % 360));
    }
    out.addPage(page);
  }
  return out.save();
}
