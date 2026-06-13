import { RUSSIAN_DATE_LABEL } from "@/i18n/documentLanguage";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { drawnRules, type Rule } from "@/lib/pdf/drawnRules";
import { readPage, type Box, type PageText } from "@/lib/pdf/pageText";
import type { FieldCandidate, FieldType } from "@/types";

const HIGH_CONFIDENCE = 0.75;
const MARGIN = 36;
const MIN_GAP = 48;

const ENGLISH_DATE_LABEL = /birth|date/iu;
const CHECKBOX_RE = /^(\[[\sx]?\]|☐|□|■|☑|✓|✔)$/i;
const UNDERSCORE_RE = /^[_.…·-]{3,}$/;
const UNDERSCORES = new Set("_.…·-");
const SOFT_HYPHEN = "­";

const STACK_MIN_LINES = 3;
const STACK_EDGE_TOL = 3;

const STACK_END_TOL = 5;
const STACK_PITCH_TOL = 3;
const STACK_MAX_PITCH_RATIO = 3;

const OCCUPIED_COVERAGE = 0.25;

const MIN_FIELD_WIDTH = 24;

const RULE_CONFIDENCE = 0.45;
const RULE_WITH_LABEL_CONFIDENCE = 0.6;
const RULE_LABEL_REACH = 27;

const RULE_LABEL_CLEARANCE = 2.1;
const LABEL_ATTACHMENT_TOLERANCE = 0.5;
const BLANK_ATTACHMENT_TOLERANCE = 0.1;

export function joinLabelWords(words: Box[]): string {
  return words.reduce((text, word, index) => {
    if (index === 0) return word.text;
    const previous = words[index - 1];
    const attachedSuffix =
      word.x0 - previous.x1 <= LABEL_ATTACHMENT_TOLERANCE &&
      ((/\p{L}$/u.test(previous.text) && /^\p{N}/u.test(word.text)) || previous.text === "[");
    return `${text}${attachedSuffix ? "" : " "}${word.text}`;
  }, "");
}

export function slugify(text: string, fallback: string): string {
  const cleaned = text
    .trim()
    .replace(/:+$/, "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .toLowerCase()
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export function guessType(label: string, kind: "checkbox" | "blank" | "gap"): FieldType {
  if (kind === "checkbox") return "checkbox";
  if (ENGLISH_DATE_LABEL.test(label) || RUSSIAN_DATE_LABEL.test(label)) return "date";
  return "text";
}

const lineKey = (word: Box) => Math.round(word.y0 / 3) * 3;

export async function detectFields(doc: PDFDocumentProxy): Promise<FieldCandidate[]> {
  const found: FieldCandidate[] = [];
  let n = 0;
  for (let page = 1; page <= doc.numPages; page += 1) {
    const proxy = await doc.getPage(page);
    const width = proxy.getViewport({ scale: 1, rotation: 0 }).width;
    const text = await readPage(proxy);

    const runs: FieldCandidate[] = [];
    n = fromUnderscores(page, width, text, runs, n);
    found.push(...mergeStacked(text.marks, runs));

    const ruled: FieldCandidate[] = [];
    n = await fromRules(page, width, proxy, text, ruled, n);
    found.push(...mergeStacked(text.marks, ruled));

    n = fromCheckboxes(page, text, found, n);
    n = fromLabelGaps(page, width, text.words, found, n);
  }
  return dedupe(found);
}

function fromUnderscores(
  page: number,
  pageWidth: number,
  text: PageText,
  out: FieldCandidate[],
  start: number,
): number {
  let n = start;
  for (const run of text.runs) {
    const label = labelLeftAt(text.words, run.x0, run.y0);
    const height = Math.max(12, Math.min(22, (run.y1 - run.y0) * 1.6 || 14));
    const y = Math.max(0, run.y0 - (height - (run.y1 - run.y0)) / 2);

    const blockers = text.marks.filter(
      (m) => Math.abs(m.y0 - run.y0) < height && m.x0 >= run.x1 - 0.5,
    );
    const limit = blockers.length > 0 ? Math.min(...blockers.map((m) => m.x0)) : pageWidth - 8;
    const width = Math.max(
      run.x1 - run.x0,
      Math.min(MIN_FIELD_WIDTH, Math.max(limit - run.x0, run.x1 - run.x0)),
    );

    const coverage = coverageBetween(run.x0, run.x1, y, y + height, text.marks);
    let confidence = run.text.length >= 8 ? 0.92 : 0.82;
    if (coverage >= OCCUPIED_COVERAGE) {
      confidence = Math.max(0.2, round2(0.7 - coverage / 2));
    }

    n += 1;
    out.push({
      id: `cand_${n}`,
      page,
      suggested_id: slugify(label, `field_${n}`),
      label: label || null,
      type: guessType(label, "blank"),
      x: run.x0,
      y,
      width: Math.min(width, pageWidth - run.x0 - 8),
      height,
      confidence,
      source: "underscore",
    });
  }
  return n;
}

function coverageBetween(
  left: number,
  right: number,
  top: number,
  bottom: number,
  marks: Box[],
): number {
  const width = Math.max(right - left, 1);
  const spans: [number, number][] = [];
  for (const mark of marks) {
    const centre = (mark.y0 + mark.y1) / 2;
    if (centre < top || centre > bottom) continue;
    const a = Math.max(left, mark.x0);
    const b = Math.min(right, mark.x1);
    if (b > a) spans.push([a, b]);
  }
  if (spans.length === 0) return 0;

  spans.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  let covered = 0;
  let [lo, hi] = spans[0];
  for (const [a, b] of spans.slice(1)) {
    if (a > hi) {
      covered += hi - lo;
      [lo, hi] = [a, b];
    } else {
      hi = Math.max(hi, b);
    }
  }
  covered += hi - lo;
  return Math.min(1, covered / width);
}

async function fromRules(
  page: number,
  pageWidth: number,
  proxy: PDFPageProxy,
  text: PageText,
  out: FieldCandidate[],
  start: number,
): Promise<number> {
  let n = start;
  for (const rule of await drawnRules(proxy)) {
    const box = ruleBox(rule);
    const height = Math.max(12, Math.min(22, (box.y1 - box.y0) * 1.6 || 14));
    const y = Math.max(0, box.y0 - (height - (box.y1 - box.y0)) / 2);

    if (coverageBetween(box.x0, box.x1, y, y + height, text.marks) >= OCCUPIED_COVERAGE) continue;

    const rawLabel =
      labelLeftAt(text.words, box.x0, box.y0, 6) ||
      labelLeftAt(text.words, box.x0, box.y0) ||
      labelAbove(text.words, box);
    const label = rawLabel.replaceAll(SOFT_HYPHEN, "").trim() ? rawLabel : "";

    n += 1;
    out.push({
      id: `cand_${n}`,
      page,
      suggested_id: slugify(label, `field_${n}`),
      label: label || null,
      type: guessType(label, "blank"),
      x: box.x0,
      y,
      width: Math.min(box.x1 - box.x0, pageWidth - box.x0 - 8),
      height,
      confidence: label ? RULE_WITH_LABEL_CONFIDENCE : RULE_CONFIDENCE,
      source: "rule",
    });
  }
  return n;
}

const RULE_THICKNESS = 1;

const ruleBox = (rule: Rule): Box => ({
  x0: rule.x0,
  y0: rule.y - RULE_THICKNESS / 2,
  x1: rule.x1,
  y1: rule.y + RULE_THICKNESS / 2,
  text: "",
});

export function labelAbove(words: Box[], rule: Box): string {
  const near = words.filter(
    (w) =>
      w.y1 > rule.y0 - RULE_LABEL_REACH &&
      w.y1 <= rule.y0 - RULE_LABEL_CLEARANCE &&
      w.x1 > rule.x0 - 4 &&
      w.x0 < rule.x1,
  );
  if (near.length === 0) return "";
  const baseline = Math.max(...near.map((w) => w.y1));
  const line = near.filter((w) => baseline - w.y1 < 4).sort((a, b) => a.x0 - b.x0);
  const label = joinLabelWords(line.slice(-6)).replace(/:+$/, "").trim();
  if (!label.replaceAll(SOFT_HYPHEN, "").trim()) return "";

  if (label.endsWith(".") && label.split(/\s+/).length > 2) return "";
  return label;
}

export function mergeStacked(marks: Box[], runs: FieldCandidate[]): FieldCandidate[] {
  if (runs.length < STACK_MIN_LINES) return runs;

  const ordered = [...runs].sort((a, b) => a.y - b.y || a.x - b.x);
  const merged: FieldCandidate[] = [];
  let group: FieldCandidate[] = [ordered[0]];

  for (const cand of ordered.slice(1)) {
    if (continuesBlock(group, cand, marks)) {
      group.push(cand);
      continue;
    }
    merged.push(...emitBlock(group));
    group = [cand];
  }
  merged.push(...emitBlock(group));
  return merged;
}

function continuesBlock(group: FieldCandidate[], next: FieldCandidate, marks: Box[]): boolean {
  const prev = group[group.length - 1];
  if (Math.abs(next.x - prev.x) > STACK_EDGE_TOL) return false;
  if (Math.abs(next.x + next.width - (prev.x + prev.width)) > STACK_END_TOL) return false;

  if (prev.confidence >= HIGH_CONFIDENCE !== (next.confidence >= HIGH_CONFIDENCE)) return false;

  const pitch = next.y - prev.y;
  if (pitch <= 0 || pitch > prev.height * STACK_MAX_PITCH_RATIO) return false;
  if (group.length >= 2) {
    const expected = group[1].y - group[0].y;
    if (Math.abs(pitch - expected) > STACK_PITCH_TOL) return false;
  }
  return !textBetween(prev, next, marks);
}

function textBetween(upper: FieldCandidate, lower: FieldCandidate, marks: Box[]): boolean {
  const gapTop = upper.y + upper.height;
  const gapBottom = lower.y;

  if (gapBottom <= gapTop) return false;

  const left = upper.x;
  const right = upper.x + upper.width;
  return marks.some((m) => {
    const centre = (m.y0 + m.y1) / 2;
    return centre > gapTop && centre < gapBottom && m.x1 > left && m.x0 < right;
  });
}

function emitBlock(group: FieldCandidate[]): FieldCandidate[] {
  if (group.length < STACK_MIN_LINES) return group;

  const first = group[0];
  const last = group[group.length - 1];

  const linePitch = (last.y - first.y) / (group.length - 1);

  const lineHeight = first.height;

  const top = first.y + (first.height - linePitch) / 2;
  return [
    {
      ...first,
      type: "multiline",
      y: Math.max(0, top),
      height: linePitch * group.length,
      x: Math.min(...group.map((c) => c.x)),
      width: Math.max(...group.map((c) => c.width)),
      line_height: lineHeight,
      line_pitch: linePitch,
      source: `${first.source}-block`,

      confidence: round2(Math.min(...group.map((c) => c.confidence)) * 0.95),
    },
  ];
}

function fromCheckboxes(
  page: number,
  text: PageText,
  out: FieldCandidate[],
  start: number,
): number {
  let n = start;
  for (const word of text.words) {
    if (!CHECKBOX_RE.test(word.text.trim())) continue;
    const label = labelRightOrLeft(text.words, word);
    const size = Math.max(10, Math.max(word.x1 - word.x0, word.y1 - word.y0) + 2);
    n += 1;
    out.push({
      id: `cand_${n}`,
      page,
      suggested_id: slugify(label, `check_${n}`),
      label: label || null,
      type: "checkbox",
      x: word.x0,
      y: word.y0,
      width: size,
      height: size,
      confidence: 0.84,
      source: "checkbox",
    });
  }
  return n;
}

function fromLabelGaps(
  page: number,
  pageWidth: number,
  words: Box[],
  out: FieldCandidate[],
  start: number,
): number {
  let n = start;
  const rightLimit = pageWidth - MARGIN;
  const lines = new Map<number, Box[]>();
  for (const word of words) {
    const key = lineKey(word);
    lines.set(key, [...(lines.get(key) ?? []), word]);
  }
  for (const line of lines.values()) {
    line.sort((a, b) => a.x0 - b.x0);
    let colon = -1;
    for (let i = line.length - 1; i >= 0; i -= 1) {
      if (line[i].text.endsWith(":")) {
        colon = i;
        break;
      }
    }
    if (colon < 0) continue;

    const labelWords = line.slice(0, colon + 1);
    const after = line.slice(colon + 1);

    if (after.length > 0 && !after.every((w) => UNDERSCORE_RE.test(w.text.replace(/ /g, "")))) {
      continue;
    }

    if (after.length > 0) continue;

    const startX = labelWords[labelWords.length - 1].x1 + 4;
    const gap = rightLimit - startX;
    if (gap < MIN_GAP) continue;

    const y0 = Math.min(...labelWords.map((w) => w.y0));
    const y1 = Math.max(...labelWords.map((w) => w.y1));
    const height = Math.max(14, Math.min(22, (y1 - y0) * 1.5));
    const y = Math.max(0, y0 - (height - (y1 - y0)) / 2);
    const label = joinLabelWords(labelWords);

    n += 1;
    out.push({
      id: `cand_${n}`,
      page,
      suggested_id: slugify(label, `field_${n}`),
      label: label.replace(/:+$/, "").trim() || null,
      type: guessType(label, "gap"),
      x: startX,
      y,
      width: Math.min(gap, 280),
      height,
      confidence: gap < 120 ? 0.62 : 0.72,
      source: "label_gap",
    });
  }
  return n;
}

export function labelLeftAt(words: Box[], x0: number, y0: number, lineTolerance = 4): string {
  const lowerTolerance = lineTolerance > 4 ? 4 : lineTolerance;
  const onLine = words.filter(
    (w) => w.y0 > y0 - lineTolerance && w.y0 < y0 + lowerTolerance,
  );
  const crossingBlanks = onLine.filter((w) => {
    const characters = [...w.text];
    const blankCharacters = characters.filter((ch) => UNDERSCORES.has(ch)).length;
    const onlyBlankCharacters = characters.every((ch) => UNDERSCORES.has(ch));
    return (
      w.x0 <= x0 + 1 &&
      w.x1 > x0 + 1 &&
      (blankCharacters >= 3 || onlyBlankCharacters)
    );
  });
  let boundary = x0 + 1;

  if (crossingBlanks.length > 0) {
    const blankBoundary = Math.min(...crossingBlanks.map((w) => w.x0));
    const before = onLine
      .filter((w) => w.x0 < blankBoundary && !crossingBlanks.includes(w))
      .sort((a, b) => a.x0 - b.x0);
    let attached = false;
    for (const word of [...before].reverse()) {
      if (word.x1 < blankBoundary - BLANK_ATTACHMENT_TOLERANCE) break;
      boundary = word.x0;
      attached = true;
    }
    if (!attached) boundary = x0 + 1;
  }

  const same = onLine
    .filter((w) => w.x1 <= x0 + 1 && w.x0 < boundary)
    .sort((a, b) => a.x0 - b.x0);
  const parts: Box[] = [];
  for (const word of [...same].reverse()) {
    if ([...word.text].filter((ch) => UNDERSCORES.has(ch)).length >= 3) break;
    parts.push(word);
  }
  parts.reverse();
  return joinLabelWords(parts.slice(-6)).replace(/:+$/, "").trim();
}

function labelRightOrLeft(words: Box[], box: Box): string {
  const same = words.filter((w) => Math.abs(w.y0 - box.y0) < 4 && w !== box);
  const right = same.filter((w) => w.x0 >= box.x1 - 1).sort((a, b) => a.x0 - b.x0);
  if (right.length > 0) {
    return joinLabelWords(right.slice(0, 6)).replace(/:+$/, "").trim();
  }
  const left = same.filter((w) => w.x1 <= box.x0 + 1).sort((a, b) => a.x0 - b.x0);
  return joinLabelWords(left.slice(-6)).replace(/:+$/, "").trim();
}

const CONTAINED_RATIO = 0.6;
const SAME_FIELD_IOU = 0.45;

type Rect = [number, number, number, number];

const rectOf = (c: FieldCandidate): Rect => [c.x, c.y, c.x + c.width, c.y + c.height];

function iou(a: Rect, b: Rect): number {
  const inter =
    Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) *
    Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  if (inter <= 0) return 0;
  const areaA = Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
  const areaB = Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const union = areaA + areaB - inter;
  return union ? inter / union : 0;
}

function dropContained(items: FieldCandidate[]): FieldCandidate[] {
  const ordered = [...items].sort((a, b) => b.width * b.height - a.width * a.height);
  const kept: FieldCandidate[] = [];
  const byPage = new Map<number, Rect[]>();

  for (const cand of ordered) {
    const box = rectOf(cand);
    const area = Math.max(cand.width * cand.height, 1e-6);
    const others = byPage.get(cand.page) ?? [];
    const swallowed = others.some((other) => {
      const inter =
        Math.max(0, Math.min(box[2], other[2]) - Math.max(box[0], other[0])) *
        Math.max(0, Math.min(box[3], other[3]) - Math.max(box[1], other[1]));
      return inter / area >= CONTAINED_RATIO;
    });
    if (swallowed) continue;
    kept.push(cand);
    byPage.set(cand.page, [...others, box]);
  }
  return kept;
}

export function dedupe(items: FieldCandidate[]): FieldCandidate[] {
  const kept: FieldCandidate[] = [];
  const byPage = new Map<number, Rect[]>();

  for (const cand of dropContained(items).sort((a, b) => b.confidence - a.confidence)) {
    const box = rectOf(cand);
    const others = byPage.get(cand.page) ?? [];
    if (others.some((other) => iou(box, other) > SAME_FIELD_IOU)) continue;
    kept.push(cand);
    byPage.set(cand.page, [...others, box]);
  }
  return kept.sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);
}

const round2 = (value: number) => Math.round(value * 100) / 100;
