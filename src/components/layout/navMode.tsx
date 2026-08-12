import { createContext, useContext } from "react";

export type NavMode = "sidebar" | "top" | "none";

const NavModeContext = createContext<NavMode>("sidebar");

export const NavModeProvider = NavModeContext.Provider;

export function useNavMode(): NavMode {
  return useContext(NavModeContext);
}
