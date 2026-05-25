import type { Hand, TemplateDocument } from "@/types";
import type { Fillo } from "@/sdk/fillo";

export interface RenderRequest {
  pdfBlob: Blob;
  template: TemplateDocument;
  data: Record<string, string>;
  fontFamily?: string;
  color?: string;

  hand?: Hand;

  language?: string;

  fonts?: Record<string, ArrayBuffer>;

  signatures?: Record<string, ArrayBuffer>;
}

async function drawHere(opts: RenderRequest): Promise<Blob> {
  const [{ renderPdf }, { builtInFonts }] = await Promise.all([
    import("@/lib/pdf/renderPdf"),
    import("@/lib/pdf/fonts"),
  ]);
  const families = opts.template.pages.flatMap((page) =>
    page.fields.map((field) => field.style.font_family),
  );
  const fonts = await builtInFonts([...families, ...(opts.fontFamily ? [opts.fontFamily] : [])]);

  for (const [family, data] of Object.entries(opts.fonts ?? {})) {
    fonts[family] = new Uint8Array(data);
  }
  const signatures: Record<string, Uint8Array> = {};
  for (const [id, data] of Object.entries(opts.signatures ?? {})) {
    signatures[id] = new Uint8Array(data);
  }

  const drawn = await renderPdf(
    new Uint8Array(await opts.pdfBlob.arrayBuffer()),
    opts.template,
    opts.data,
    {
      fonts,
      signatures,
      fontFamily: opts.fontFamily,
      color: opts.color,
      hand: opts.hand,
      language: opts.language,
    },
  );
  return new Blob([drawn as BlobPart], { type: "application/pdf" });
}

export function browserComputeFor(_fillo: Fillo) {
  return {
    render: async (opts: RenderRequest): Promise<Blob> => drawHere(opts),
    selectPages: async (opts: { pdfBlob: Blob; keep: number[]; rotate?: number[] }): Promise<Blob> => {
      const { selectPages } = await import("@/lib/pdf/selectPages");
      const edited = await selectPages(
        new Uint8Array(await opts.pdfBlob.arrayBuffer()),
        opts.keep,
        opts.rotate,
      );
      return new Blob([edited as BlobPart], { type: "application/pdf" });
    },
  };
}
