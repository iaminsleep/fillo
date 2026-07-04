
type Root = Document | ShadowRoot;

export function revealField(root: Root, fieldId: string): void {
  const field = root.querySelector(`[data-fill-field-id="${CSS.escape(fieldId)}"]`);
  const scroller = root.querySelector("[data-pdf-scroll-container]");
  if (!(field instanceof HTMLElement) || !(scroller instanceof HTMLElement)) return;

  const fieldRect = field.getBoundingClientRect();
  const viewRect = scroller.getBoundingClientRect();

  const covered = coveredHeight(root, viewRect);
  const visibleHeight = Math.max(viewRect.height - covered, 80);

  const left =
    scroller.scrollLeft + (fieldRect.left - viewRect.left) - viewRect.width / 2 + fieldRect.width / 2;
  const top =
    scroller.scrollTop + (fieldRect.top - viewRect.top) - visibleHeight / 2 + fieldRect.height / 2;

  scroller.scrollTo({
    left: Math.max(0, left),
    top: Math.max(0, top),
    behavior: "smooth",
  });
}

function coveredHeight(root: Root, viewRect: DOMRect): number {
  let covered = 0;
  for (const el of root.querySelectorAll("[data-covers-canvas]")) {
    const rect = el.getBoundingClientRect();
    if (rect.height === 0) continue;
    const overlap = viewRect.bottom - rect.top;
    if (overlap > covered) covered = overlap;
  }
  return Math.max(0, Math.min(covered, viewRect.height * 0.6));
}
