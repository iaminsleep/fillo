

export type EditorShortcut = "save" | "undo" | "redo" | "duplicate" | "selectAll" | null;

export function editorShortcut(
  event: Pick<KeyboardEvent, "code" | "ctrlKey" | "metaKey" | "shiftKey">,
): EditorShortcut {
  if (!event.ctrlKey && !event.metaKey) return null;
  if (event.code === "KeyS") return "save";
  if (event.code === "KeyY") return "redo";
  if (event.code === "KeyZ") return event.shiftKey ? "redo" : "undo";

  if (event.code === "KeyD" && !event.shiftKey) return "duplicate";
  if (event.code === "KeyA" && !event.shiftKey) return "selectAll";
  return null;
}

export function isTypingTarget(
  event: Pick<KeyboardEvent, "target"> & { composedPath?: () => EventTarget[] },
): boolean {
  const target = (event.composedPath?.()[0] ?? event.target) as HTMLElement | null;
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}
