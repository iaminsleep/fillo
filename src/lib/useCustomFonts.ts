import { useCallback, useEffect, useState } from "react";
import { loadAllCustomFonts } from "./customFonts";
import { useStorage } from "@/storage";
import type { CustomFont } from "@/storage/DocumentStorage";

export function useCustomFonts() {
  const storage = useStorage();
  const [fonts, setFonts] = useState<CustomFont[]>([]);

  const refresh = useCallback(async () => {
    setFonts(await loadAllCustomFonts(storage));
  }, [storage]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (file: File) => {
      const font = await storage.addCustomFont(file);
      await refresh();
      return font;
    },
    [storage, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await storage.deleteCustomFont(id);
      await refresh();
    },
    [storage, refresh],
  );

  return { fonts, add, remove, refresh };
}
