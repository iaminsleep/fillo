#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import fontkit from "@cantoo/fontkit";
import { PDFDocument, rgb } from "@cantoo/pdf-lib";

const width = 595;
const height = 842;
const margin = 56;
const labelSize = 9;
const fieldHeight = 18;
const ruleDrop = 20;
const linePitch = 26;
const signatureTop = 580;
const signatureSize = 10;
const signatureLine = "Signature ______________________          Date ______________";

const rows = [
  { label: "Full name", top: 160, full: true },
  { label: "Date of birth", top: 220, type: "date" },
  { label: "Phone", top: 280 },
  { label: "Address", top: 340, full: true },
  { label: "Notes", top: 400, full: true, lines: 4 },
];

const doc = await PDFDocument.create({ updateMetadata: false });
doc.registerFontkit(fontkit);
const font = await doc.embedFont(await readFile(new URL("../fonts/arial.ttf", import.meta.url)), { subset: true });
const page = doc.addPage([width, height]);

function text(value, top, size, gray) {
  page.drawText(value, { x: margin, y: height - top, font, size, color: rgb(gray, gray, gray) });
}

function rule(x, length, top, gray) {
  const y = height - top;
  page.drawLine({ start: { x, y }, end: { x: x + length, y }, thickness: 0.75, color: rgb(gray, gray, gray) });
}

function field(index, label, type, x, y, w, h, multiline = false) {
  const round = (value) => Number(value.toFixed(2));
  return {
    id: `field_${index + 1}`, type, label,
    x: round(x), y: round(y), width: round(w), height: round(h),
    style: {
      font_family: "handwriting", font_size: 12, font_weight: "normal", align: "left", color: "black",
      ...(multiline && { line_height: linePitch }),
    },
    required: false, multiline,
  };
}

text("Sample form", 90, 18, 0);
rule(margin, width - 2 * margin, 126, 0.75);

const fields = rows.map(({ label, top, full, type, lines = 1 }, index) => {
  text(label, top, labelSize, 0.4);
  const fieldWidth = full ? width - 2 * margin : 240;
  const firstRule = top + ruleDrop;
  for (let line = 0; line < lines; line++) rule(margin, fieldWidth, firstRule + line * linePitch, 0.55);
  const multiline = lines > 1;
  return field(index, label, type ?? (multiline ? "multiline" : "text"),
    margin, firstRule - fieldHeight, fieldWidth, fieldHeight + (lines - 1) * linePitch, multiline);
});

text(signatureLine, signatureTop, signatureSize, 0.4);
const signatureFields = [{ label: "Signature", type: "text" }, { label: "Date", type: "date" }];
for (const [index, run] of [...signatureLine.matchAll(/_+/g)].entries()) {
  const { label, type } = signatureFields[index];
  const x0 = font.widthOfTextAtSize(signatureLine.slice(0, run.index), signatureSize);
  const x1 = font.widthOfTextAtSize(signatureLine.slice(0, run.index + run[0].length), signatureSize);
  fields.push(field(fields.length, label, type, margin + x0, signatureTop - fieldHeight, x1 - x0, fieldHeight));
}

const output = new URL("../public/samples/", import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL("sample-form.pdf", output), await doc.save());
await writeFile(new URL("sample-form.json", output),
  JSON.stringify({ pages: [{ page: 1, width, height, fields }] }, null, 2) + "\n");
console.log("Sample saved to public/samples/.");
