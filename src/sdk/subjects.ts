import type { EntityKind } from "./context";

export function subjectsKey(subjects: Record<EntityKind, string> = {}): string {
  return Object.entries(subjects)
    .filter(([, id]) => Boolean(id))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([kind, id]) => `${kind}=${id}`)
    .join(";");
}
