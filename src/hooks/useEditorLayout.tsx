import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Size } from "@/hooks/useElementSize";

export type EditorSize = "desktop" | "tablet" | "mobile";

const EditorBoxContext = createContext<Size | null>(null);

export function EditorBoxProvider({
  size,
  children,
}: {
  size: Size | null;
  children: ReactNode;
}) {
  return <EditorBoxContext.Provider value={size}>{children}</EditorBoxContext.Provider>;
}

export function useEditorLayout(): {
  size: EditorSize;
  portrait: boolean;

  docked: boolean;

  touch: boolean;

  short: boolean;

  measured: boolean;
} {
  const box = useContext(EditorBoxContext);

  const touch = useMediaQuery("(pointer: coarse)");
  const windowSize = useWindowSize();
  const { width, height } = box ?? windowSize;

  const size: EditorSize = width >= 1280 ? "desktop" : width >= 768 ? "tablet" : "mobile";
  return {
    size,
    portrait: height >= width,
    docked: size === "desktop",
    touch,
    short: height <= 480,
    measured: box !== null,
  };
}

function useWindowSize(): Size {
  const [size, setSize] = useState(read);

  useEffect(() => {
    const update = () => setSize(read());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return size;
}

function read(): Size {
  if (typeof window === "undefined") return { width: 1280, height: 800 };
  return { width: window.innerWidth, height: window.innerHeight };
}
