import { createContext, useContext, type ReactNode } from "react";
import { Fillo, type FilloClient } from "./fillo";

const FilloContext = createContext<Fillo | null>(null);

export function FilloProvider({ client, children }: { client: FilloClient; children: ReactNode }) {
  return <FilloContext.Provider value={client as Fillo}>{children}</FilloContext.Provider>;
}

export function useFillo(): Fillo {
  return useContext(FilloContext) ?? defaultFillo();
}

export function useProvidedFillo(): Fillo {
  const fillo = useContext(FilloContext);
  if (!fillo) {
    throw new Error(
      "[fillo] FilloWorkspace and FilloEditor must be inside <FilloProvider client={createFillo({ … })}>.",
    );
  }
  return fillo;
}

let fallback: Fillo | null = null;

export function defaultFillo(): Fillo {
  fallback ??= new Fillo();
  return fallback;
}
