

export const CONTEXT_DRAG_TYPE = "application/x-fillo-context";

export interface ContextDragPayload {
  key: string;
  value: string;
}

export function readContextDrag(data: DataTransfer): ContextDragPayload | null {
  const raw = data.getData(CONTEXT_DRAG_TYPE);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as ContextDragPayload).key === "string" &&
      typeof (parsed as ContextDragPayload).value === "string"
    ) {
      return parsed as ContextDragPayload;
    }
  } catch {

  }
  return null;
}
