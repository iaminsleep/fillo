import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export const APPEARANCES = ["system", "light", "dark"] as const;
type Appearance = (typeof APPEARANCES)[number];

const STORAGE_KEY = "fillo.appearance";
const SYSTEM_LIGHT = "(prefers-color-scheme: light)";

const AppearanceContext = createContext<{
  preference: Appearance;
  setPreference: (value: Appearance) => void;
} | null>(null);

function savedAppearance(): Appearance {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark") return value;
  } catch {}
  return "system";
}

export function AppAppearanceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(savedAppearance);

  useEffect(() => {
    const system = window.matchMedia(SYSTEM_LIGHT);
    const updateScheme = () => {
      const light = preference === "light" || (preference === "system" && system.matches);
      document.documentElement.dataset.filloScheme = light ? "light" : "dark";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f4f6f9" : "#12161c");
    };
    updateScheme();
    if (preference !== "system") return;
    system.addEventListener("change", updateScheme);
    return () => system.removeEventListener("change", updateScheme);
  }, [preference]);

  const choose = (value: Appearance) => {
    try { localStorage.setItem(STORAGE_KEY, value); } catch {}
    setPreference(value);
  };

  return (
    <AppearanceContext.Provider value={{ preference, setPreference: choose }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export const useAppAppearance = () => useContext(AppearanceContext);
