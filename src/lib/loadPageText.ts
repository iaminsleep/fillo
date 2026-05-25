import { withPdf } from "@/lib/pdfDocument";
import type { TextBox } from "./pageText";

export async function loadPageTextBoxes(url: string, pageNumber: number): Promise<TextBox[]> {
  return withPdf(url, async (pdf) => {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const boxes: TextBox[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const [, , , scaleY, tx, ty] = item.transform as number[];
      const height = Math.abs(item.height || scaleY) || Math.abs(scaleY);
      boxes.push({
        text: item.str,
        x: tx,

        y: viewport.height - ty - height,
        width: item.width,
        height,
      });
    }
    return boxes;
  });
}
