import { beforeEach, describe, expect, it } from "vitest";
import { appStores } from "@/stores/StoreProvider";
import type { FieldCandidate } from "../types";

const NAMING = { field: "item", check: "tick" };

const candidate = (over: Partial<FieldCandidate> = {}): FieldCandidate => ({
  id: "cand_1",
  page: 1,
  suggested_id: "section",
  label: "Section",
  type: "text",
  x: 60,
  y: 60,
  width: 400,
  height: 20,
  confidence: 0.9,
  source: "underscore",
  ...over,
});

function seed(cands: FieldCandidate[]) {
  appStores().editor.setState({
    pages: [{ page: 1, width: 600, height: 800, fields: [] }],
    candidates: cands,
  } as never);
}

const fields = () => appStores().editor.getState().pages[0].fields;

describe("accepting a detected field", () => {
  beforeEach(() => seed([]));

  it("turns a multiline candidate into a multiline field", () => {
    seed([candidate({ type: "multiline", height: 100, line_height: 20 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    expect(fields()[0].multiline).toBe(true);
    expect(fields()[0].height).toBe(100);
  });

  it("keeps a tall block's font the same as a single line of it", () => {
    seed([candidate({ type: "multiline", height: 100, line_height: 20 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    const blockSize = fields()[0].style.font_size;

    seed([candidate({ height: 20 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    const lineSize = fields()[0].style.font_size;

    expect(blockSize).toBe(lineSize);
  });

  it("Uses field height when line height is absent", () => {
    seed([candidate({ height: 24 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    expect(fields()[0].style.font_size).toBeCloseTo(24 * 0.72, 1);
  });

  it("sizes every field the same way when accepting all at once", () => {
    seed([
      candidate({ id: "cand_1", type: "multiline", height: 100, line_height: 20 }),
      candidate({ id: "cand_2", suggested_id: "other", y: 200, height: 20 }),
    ]);
    appStores().editor.getState().acceptAllCandidates(NAMING);
    const sizes = fields().map((f) => f.style.font_size);
    expect(sizes[0]).toBe(sizes[1]);
  });
});

describe("line spacing of an accepted block", () => {
  beforeEach(() => seed([]));

  it("keeps the spacing measured between the form's rules", () => {
    seed([candidate({ type: "multiline", height: 100, line_height: 18, line_pitch: 26 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);

    expect(fields()[0].style.line_height).toBe(26);
  });

  it("Leaves unmeasured line spacing unset", () => {
    seed([candidate({ type: "multiline", height: 100, line_height: 20 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);

    expect(fields()[0].style.line_height).toBeNull();
  });

  it("carries the spacing through accept-all as well", () => {
    seed([
      candidate({ type: "multiline", height: 100, line_height: 18, line_pitch: 26 }),
      candidate({ id: "cand_2", suggested_id: "other", height: 20 }),
    ]);
    appStores().editor.getState().acceptAllCandidates(NAMING);
    const block = fields().find((f) => f.multiline);
    expect(block?.style.line_height).toBe(26);
  });

  it("rounds the measured spacing to a tenth of a point", () => {

    seed([candidate({ type: "multiline", height: 100, line_height: 18, line_pitch: 80 / 3 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    expect(fields()[0].style.line_height).toBe(26.7);
  });

  it("rounds it the same way through accept-all", () => {
    seed([
      candidate({ type: "multiline", height: 100, line_height: 18, line_pitch: 13.271006011962896 }),
      candidate({ id: "cand_2", suggested_id: "other", height: 20 }),
    ]);
    appStores().editor.getState().acceptAllCandidates(NAMING);
    expect(fields().find((f) => f.multiline)?.style.line_height).toBe(13.3);
  });

  it("Uses consistent font sizes for merged rules", () => {

    seed([candidate({ type: "multiline", height: 100, line_height: 18.6, line_pitch: 13.3 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    const blockSize = fields()[0].style.font_size;

    seed([candidate({ height: 18.6 })]);
    appStores().editor.getState().acceptCandidate("cand_1", NAMING);
    expect(blockSize).toBe(fields()[0].style.font_size);
  });
});
