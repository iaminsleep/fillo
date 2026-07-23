import type { CustomFont, DocumentStorage } from "@/storage/DocumentStorage";

const registered = new Set<string>();

export function isCustomFont(family: string): boolean {
  return family.startsWith("custom:");
}

export async function ensureCustomFontLoaded(storage: DocumentStorage, family: string): Promise<void> {
  if (!isCustomFont(family) || registered.has(family)) return;
  if (typeof FontFace === "undefined") return;

  registered.add(family);
  try {
    const data = await storage.getCustomFontData(family);
    const face = new FontFace(family, data);
    await face.load();
    document.fonts.add(face);
  } catch {

    registered.delete(family);
  }
}

export async function loadAllCustomFonts(storage: DocumentStorage): Promise<CustomFont[]> {
  const fonts = await storage.listCustomFonts();
  await Promise.all(fonts.map((f) => ensureCustomFontLoaded(storage, f.family)));
  return fonts;
}

export async function fontsForRender(
  storage: DocumentStorage,
  families: readonly string[],
): Promise<Record<string, ArrayBuffer>> {
  const wanted = [...new Set(families.filter(isCustomFont))];
  const out: Record<string, ArrayBuffer> = {};
  await Promise.all(
    wanted.map(async (family) => {
      try {
        out[family] = await storage.getCustomFontData(family);
      } catch {

      }
    }),
  );
  return out;
}
