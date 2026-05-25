import { useEffect, useState } from "react";
import { loadPageTextBoxes } from "./loadPageText";
import type { TextBox } from "./pageText";

export function usePageText(url: string, page: number): TextBox[] {
  const [boxes, setBoxes] = useState<TextBox[]>([]);

  useEffect(() => {
    if (!url || !page) {
      setBoxes([]);
      return;
    }
    let cancelled = false;
    setBoxes([]);
    void loadPageTextBoxes(url, page)
      .then((next) => {
        if (!cancelled) setBoxes(next);
      })
      .catch(() => {

      });
    return () => {
      cancelled = true;
    };
  }, [url, page]);

  return boxes;
}
