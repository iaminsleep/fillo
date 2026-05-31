import * as pdfjs from "pdfjs-dist";
import { pdfWorker } from "@/lib/pdfWorker";
import type { PageInfo } from "@/types";

export async function analyzePdfPages(data: ArrayBuffer | Blob): Promise<{
  page_count: number;
  pages: PageInfo[];
}> {
  const buffer = data instanceof Blob ? await data.arrayBuffer() : data;
  const pdf = await pdfjs.getDocument({ data: buffer.slice(0), worker: await pdfWorker() }).promise;
  try {
    const pages: PageInfo[] = [];
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      pages.push({
        page: i,
        width: viewport.width,
        height: viewport.height,
      });
    }
    return { page_count: pdf.numPages, pages };
  } finally {
    await pdf.destroy();
  }
}
