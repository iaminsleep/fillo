import * as pdfjs from "pdfjs-dist";
import { pdfWorker } from "@/lib/pdfWorker";

interface Entry {
  document: Promise<pdfjs.PDFDocumentProxy>;
  refs: number;
}

const open = new Map<string, Entry>();

export function acquirePdf(url: string): Promise<pdfjs.PDFDocumentProxy> {
  const existing = open.get(url);
  if (existing) {
    existing.refs += 1;
    return existing.document;
  }

  const entry: Entry = {
    refs: 1,
    document: pdfWorker()
      .then((worker) =>
        pdfjs.getDocument({
          url,
          worker,
          useSystemFonts: false,
          fontExtraProperties: true,
        }).promise,
      )
      .catch((err: unknown) => {

        if (open.get(url) === entry) open.delete(url);
        throw err;
      }),
  };
  open.set(url, entry);
  return entry.document;
}

export function releasePdf(url: string): void {
  const entry = open.get(url);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs > 0) return;
  open.delete(url);
  void entry.document.then(
    (document) => document.destroy(),
    () => {

    },
  );
}

export async function withPdf<T>(
  url: string,
  use: (document: pdfjs.PDFDocumentProxy) => Promise<T>,
): Promise<T> {
  const document = await acquirePdf(url);
  try {
    return await use(document);
  } finally {
    releasePdf(url);
  }
}
