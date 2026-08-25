import { Monitor, Moon, Sun } from "lucide-react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { APPEARANCES, useAppAppearance } from "./AppAppearance";

const ICONS = { system: Monitor, light: Sun, dark: Moon };

export function AppearanceSetting() {
  const t = useT();
  const labels = { system: t("settings.system"), light: t("settings.light"), dark: t("settings.dark") };
  const appearance = useAppAppearance();
  if (!appearance) return null;

  return (
    <div
      className="grid max-w-md grid-cols-3 gap-1 rounded-md border border-border bg-background p-1"
      role="group"
      aria-label={t("settings.appearance")}
    >
      {APPEARANCES.map((value) => {
        const Icon = ICONS[value];
        const active = appearance.preference === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => appearance.setPreference(value)}
            className={cn(
              "flex min-h-10 min-w-0 items-center justify-center gap-2 rounded-sm px-1 text-ui font-medium transition-colors",
              "max-[360px]:flex-col max-[360px]:gap-1",
              active ? "selected-control ring-1 ring-inset ring-accent-line" : "text-muted-foreground hover:bg-elevated",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {labels[value]}
          </button>
        );
      })}
    </div>
  );
}
