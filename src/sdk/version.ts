

declare const __FILLO_VERSION__: string | undefined;

export const FILLO_VERSION: string =
  typeof __FILLO_VERSION__ === "string" ? __FILLO_VERSION__ : "dev";
