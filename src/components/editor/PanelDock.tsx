import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { EditorSize } from "@/hooks/useEditorLayout";
import type { DockPanel } from "@/components/editor/EditorDockBar";
import { useT, type TKey } from "@/i18n";

export function dockSide(
  panel: Exclude<DockPanel, null>,
  size: EditorSize,
  portrait: boolean,
): "left" | "right" | "bottom" {
  if (size === "mobile" || portrait) return "bottom";
  if (panel === "pages") return "left";
  return "right";
}

const TITLE_KEYS: Record<Exclude<DockPanel, null>, TKey> = {
  pages: "panels.pages",
  fields: "panels.fields",
  properties: "panels.properties",
  tools: "panels.tools",
};

export function PanelDock({
  panel,
  title,
  size,
  portrait,
  onClose,
  children,
}: {
  panel: DockPanel;

  title?: string;
  size: EditorSize;
  portrait: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  if (!panel) return null;
  const side = dockSide(panel, size, portrait);
  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={side}
        aria-label={title ?? t(TITLE_KEYS[panel])}
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{title ?? t(TITLE_KEYS[panel])}</SheetTitle>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
