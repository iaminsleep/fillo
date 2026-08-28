import type { DocumentStorage } from "@/storage/DocumentStorage";
import type { TemplatePage } from "@/types";

const PDF = "samples/sample-form.pdf";
const MARKUP = "samples/sample-form.json";

async function fetchOrThrow(url: string): Promise<Response> {
  const res = await fetch(url, { mode: "same-origin" });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

export async function createSampleTemplate(storage: DocumentStorage, assetsBaseUrl: string): Promise<string> {
  const url = (name: string) => (assetsBaseUrl ? `${assetsBaseUrl}/${name}` : `/${name}`);
  const [pdfRes, markupRes] = await Promise.all([fetchOrThrow(url(PDF)), fetchOrThrow(url(MARKUP))]);

  const blob = await pdfRes.blob();
  const markup = (await markupRes.json()) as { pages: TemplatePage[] };

  const document = await storage.createDocumentFromPdf(
    new File([blob], "sample-form.pdf", { type: "application/pdf" }),
  );
  const template = await storage.createTemplate(document.id);
  await storage.updateTemplateDraft(template.id, markup.pages);
  return template.id;
}
