import { browserComputeFor } from "@/lib/operations/browserCompute";
import { fontsForRender } from "@/lib/customFonts";
import { signaturesForRender } from "@/lib/useSignatures";
import { isFieldFilled } from "@/lib/fillPreview";
import type { Fillo } from "@/sdk/fillo";
import { storageFor } from "@/storage";
import type { Hand, TemplateResponse } from "@/types";
import { MissingRequiredFields } from "@/lib/documentErrors";

export { MissingRequiredFields };
import type { Locale } from "@/i18n";

export interface BuildDocumentOptions {
  templateId: string;

  values: Record<string, string>;

  fontFamily?: string;

  color?: string;

  hand?: Hand;

  language?: Locale;
}

export interface BuiltDocument {
  blob: Blob;
  template: TemplateResponse;
}

export async function buildDocument(fillo: Fillo, options: BuildDocumentOptions): Promise<BuiltDocument> {
  const storage = storageFor(fillo.config);
  const template = await storage.getTemplate(options.templateId);
  const fields = template.content.pages.flatMap((page) => page.fields);

  const missing = fields.filter((f) => f.required && !isFieldFilled(f, options.values[f.id]));
  if (missing.length > 0) throw new MissingRequiredFields(missing);

  const pdfBlob = await storage.getDocumentPdfBlob(template.document_id);
  const blob = await browserComputeFor(fillo).render({
    pdfBlob,
    template: template.content,
    data: options.values,
    fontFamily: options.fontFamily,
    color: options.color,
    hand: options.hand,
    language: options.language,
    fonts: await fontsForRender(storage, [
      ...fields.map((f) => f.style.font_family),
      ...(options.fontFamily ? [options.fontFamily] : []),
    ]),

    signatures: await signaturesForRender(
      storage,
      fields.filter((f) => f.type === "signature").map((f) => options.values[f.id] ?? ""),
    ),
  });

  return { blob, template };
}
