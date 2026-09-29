

export type FilloAccess = "full" | "fill" | "view";

export function canDesign(access: FilloAccess): boolean {
  return access === "full";
}

export function canFill(access: FilloAccess): boolean {
  return access !== "view";
}
