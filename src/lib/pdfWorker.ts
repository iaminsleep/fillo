import * as pdfjs from "pdfjs-dist";
import { pdfWorkerSource } from "./pdfWorkerSource";

let worker: Promise<pdfjs.PDFWorker> | null = null;

export function pdfWorker(): Promise<pdfjs.PDFWorker> {
  worker ??= start().catch((err: unknown) => {

    worker = null;
    throw err;
  });
  return worker;
}

async function start(): Promise<pdfjs.PDFWorker> {
  const source = pdfWorkerSource();
  if (source) {
    pdfjs.GlobalWorkerOptions.workerSrc = source;
    return new pdfjs.PDFWorker();
  }
  const { default: code } = await import("pdfjs-dist/build/pdf.worker.min.mjs?raw");

  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  return pdfjs.PDFWorker.fromPort({ port: new Worker(url, { type: "module" }) });
}
