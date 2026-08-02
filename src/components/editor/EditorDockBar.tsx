import { FileStack, LayoutList, SlidersHorizontal, Wrench, type LucideIcon } from "lucide-react";
import { useEditorStore } from "@/stores/StoreProvider";
import { useEditorLayout } from "@/hooks/useEditorLayout";
import { useFilloInstance } from "@/sdk/instance";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export type DockPanel = "pages" | "fields" | "properties" | "tools" | null;

export function EditorDockBar({
  open,
  onOpen,
}: {
  open: DockPanel;
  onOpen: (panel: DockPanel) => void;
}) {
  const t = useT();
  const mode = useEditorStore((s) => s.mode);

  const { short } = useEditorLayout();
  const { embedded } = useFilloInstance();
  const items: { id: Exclude<DockPanel, null>; label: string; icon: LucideIcon }[] = [
    { id: "pages", label: t("panels.pages"), icon: FileStack },
    { id: "fields", label: t("panels.fields"), icon: LayoutList },
    { id: "properties", label: t("panels.properties"), icon: SlidersHorizontal },
    {
      id: "tools",
      label: mode === "fill" ? t("panels.actions") : t("panels.tools"),
      icon: Wrench,
    },
  ];

  return (
    <nav
      data-covers-canvas
      aria-label={t("panels.dock")}
      className={cn(

        "z-30 grid shrink-0 grid-cols-4 gap-1 border-t border-line bg-surface px-2 pt-1",
        embedded ? "pb-1" : "pb-[max(0.25rem,env(safe-area-inset-bottom))]",
      )}
    >
      {items.map((item) => {
        const active = open === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            aria-label={item.label}
            onClick={() => onOpen(active ? null : item.id)}
            className={cn(
              "flex min-w-0 items-center justify-center rounded-md transition-colors",
              short ? "min-h-9 py-1" : "min-h-11 flex-col gap-1 py-1.5",
              active ? "selected-control" : "text-muted-foreground hover:bg-elevated hover:text-foreground",
            )}
          >
            <item.icon className="size-5" strokeWidth={1.75} aria-hidden />
            <span className={cn("max-w-full truncate px-1 text-micro font-medium", short && "sr-only")}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
