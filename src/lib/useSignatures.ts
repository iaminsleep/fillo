import { useCallback, useEffect, useState } from "react";
import { useStorage } from "@/storage";
import type { DocumentStorage, Signature } from "@/storage/DocumentStorage";

const urls = new Map<string, string>();

export async function signatureUrl(storage: DocumentStorage, id: string): Promise<string> {
  const cached = urls.get(id);
  if (cached) return cached;
  const data = await storage.getSignatureData(id);
  const url = URL.createObjectURL(new Blob([data], { type: "image/png" }));
  urls.set(id, url);
  return url;
}

function forget(id: string): void {
  const url = urls.get(id);
  if (!url) return;
  URL.revokeObjectURL(url);
  urls.delete(id);
}

export async function signaturesForRender(
  storage: DocumentStorage,
  ids: readonly string[],
): Promise<Record<string, ArrayBuffer>> {
  const wanted = [...new Set(ids.filter(Boolean))];
  const out: Record<string, ArrayBuffer> = {};
  await Promise.all(
    wanted.map(async (id) => {
      try {
        out[id] = await storage.getSignatureData(id);
      } catch {

      }
    }),
  );
  return out;
}

export function useSignatures() {
  const storage = useStorage();
  const [signatures, setSignatures] = useState<Signature[]>([]);

  const refresh = useCallback(async () => {
    setSignatures(await storage.listSignatures());
  }, [storage]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (png: Blob, name: string) => {
      const signature = await storage.addSignature(png, name);
      await refresh();
      return signature;
    },
    [storage, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await storage.deleteSignature(id);
      forget(id);
      await refresh();
    },
    [storage, refresh],
  );

  return { signatures, add, remove, refresh };
}
