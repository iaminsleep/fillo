import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { DICTIONARIES } from "@/i18n/translate";
import { FilloEventsProvider, useFilloEventsRef, type FilloEvents } from "@/sdk/events";
import { FilloErrorBoundary } from "@/sdk/FilloErrorBoundary";
import { isRecording, logError, logEvent } from "./sessionLog";

function screen(path: string): string {
  if (path.startsWith("/editor/")) return "editor";
  if (["/dashboard", "/templates", "/documents", "/settings"].includes(path)) return path.slice(1);
  return "other";
}

const labels = new Map<string, string>();

function indexLabels(tree: object, parent = "") {
  for (const [name, value] of Object.entries(tree)) {
    const key = parent ? parent + "." + name : name;
    if (typeof value === "string" && !value.includes("{") && !labels.has(value)) labels.set(value, key);
    else if (value && typeof value === "object") indexLabels(value, key);
  }
}

function controlName(element: Element) {
  if (!labels.size) {
    for (const dictionary of Object.values(DICTIONARIES)) indexLabels(dictionary);
  }
  const explicit = element.getAttribute("data-log-action");
  if (explicit) return explicit;
  for (const value of [element.getAttribute("aria-label"), element.getAttribute("title"), element.textContent]) {
    const label = value && labels.get(value.trim());
    if (label) return label;
  }
  return element.tagName.toLowerCase();
}

function captureAction(event: MouseEvent) {
  if (!isRecording() || !(event.target instanceof Element)) return;
  const control = event.target.closest(
    "button, a[href], [role=button], [role=menuitem], [role=tab], [role=switch], [data-log-action], summary",
  );
  if (control?.closest("[data-log-ignore]")) return;
  const route = screen(window.location.pathname);
  if (control) {
    const page = Number(control.getAttribute("data-log-page"));
    logEvent("ui.action", { screen: route, action: controlName(control), ...(page > 0 && { page }) });
  } else if (event.target.closest("[data-field-overlay]")) {
    logEvent("editor.canvas_click", { screen: route });
  }
}

function captureChange(event: Event) {
  const target = event.target;
  if (!isRecording() || !(target instanceof Element) || target.closest("[data-log-ignore]")) return;
  if (target instanceof HTMLInputElement) {
    if (!["file", "checkbox", "radio", "number", "range", "color", "date"].includes(target.type)) return;
    logEvent("ui.change", {
      screen: screen(window.location.pathname), action: controlName(target), input: target.type,
      ...(target.type === "file" && { count: target.files?.length ?? 0 }),
    });
  } else if (target instanceof HTMLSelectElement) {
    logEvent("ui.change", { screen: screen(window.location.pathname), action: controlName(target), option: target.selectedIndex });
  }
}

const shortcutKeys = new Set(["KeyA", "KeyC", "KeyV", "KeyX", "KeyS", "KeyZ", "KeyY", "KeyP", "KeyD", "Space"]);
const controlKeys = new Set(["Escape", "Tab", "Delete", "Enter", "BracketLeft", "BracketRight"]);

function captureShortcut(event: KeyboardEvent) {
  if (!isRecording() || event.repeat || event.isComposing) return;
  const modifier = event.ctrlKey || event.metaKey;
  if (modifier ? !shortcutKeys.has(event.code) : !controlKeys.has(event.code)) return;
  if (event.target instanceof Element &&
    event.target.closest("input, textarea, [contenteditable], [data-log-ignore]") &&
    event.code !== "Tab" && event.code !== "Escape" && !["KeyS", "KeyZ", "KeyY", "KeyP", "Space"].includes(event.code)) return;
  logEvent("ui.shortcut", {
    screen: screen(window.location.pathname), key: event.code, control: modifier, shift: event.shiftKey,
  });
}

export function AppLog({ children }: { children: ReactNode }) {
  const location = useLocation();
  const lastLocation = useRef<string>();
  const events = useFilloEventsRef({
    onTemplateSaved: ({ version }) => logEvent("template.saved", { version }),
    onDocumentRendered: ({ templateVersion }) => logEvent("pdf.rendered", { version: templateVersion }),
    onError: ({ error, code, kind, componentStack }) => logError("app.error", error, { code, kind }, componentStack),
  } satisfies FilloEvents);

  useEffect(() => {
    if (location.pathname === "/" || lastLocation.current === location.pathname) return;
    lastLocation.current = location.pathname;
    const route = screen(location.pathname);
    logEvent("app.navigation", { screen: route });
  }, [location.pathname]);

  useEffect(() => {
    document.addEventListener("click", captureAction, true);
    document.addEventListener("change", captureChange, true);
    document.addEventListener("keydown", captureShortcut, true);
    return () => {
      document.removeEventListener("click", captureAction, true);
      document.removeEventListener("change", captureChange, true);
      document.removeEventListener("keydown", captureShortcut, true);
    };
  }, []);

  return (
    <FilloEventsProvider value={events}>
      <FilloErrorBoundary onError={(error, info) => logError("react.error", error, undefined, info.componentStack ?? undefined)}>
        {children}
      </FilloErrorBoundary>
    </FilloEventsProvider>
  );
}
