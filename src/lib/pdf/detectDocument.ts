import * as pdfjs from "pdfjs-dist";
import type { DetectFieldsResponse } from "@/types";
import { pdfWorker } from "@/lib/pdfWorker";
import { detectFields } from "./detectFields";

export async function detectDocumentFields(pdfBlob: Blob): Promise<DetectFieldsResponse> {
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(await pdfBlob.arrayBuffer()),
    worker: await pdfWorker(),
    useSystemFonts: false,
    fontExtraProperties: true,
  }).promise;
  try {
    return { candidates: await detectFields(pdf) };
  } finally {
    await pdf.destroy();
  }
}
