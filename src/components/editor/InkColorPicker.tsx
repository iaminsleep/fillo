import { INK_COLORS, type InkColor } from "@/types";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { useId } from "react";

export function InkColorPicker({
  value,
  onChange,
  includeTemplate,
  allowCustom,
}: {
  value: InkColor | "template" | string;
  onChange: (value: InkColor | "template" | string) => void;
  includeTemplate?: boolean;
  allowCustom?: boolean;
}) {
  const t = useT();
  const customInputId = useId();
  const isCustom = typeof value === "string" && value !== "template" && !INK_COLORS.some((c) => c.value === value);

  return (

    <div
      className="flex flex-wrap items-center gap-2 pt-1"
      role="radiogroup"
      aria-label={t("ink.group")}
    >
      {includeTemplate && (
        <button
          type="button"
          role="radio"
          aria-checked={value === "template"}
          className={cn(
            "h-8 rounded-sm px-3 text-ui font-medium",
            value === "template"
              ? "selected-control"
              : "text-muted-foreground ring-1 ring-border hover:bg-elevated hover:text-foreground",
          )}
          onClick={() => onChange("template")}
        >
          {t("common.asInTemplate")}
        </button>
      )}
      {INK_COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          role="radio"
          aria-label={t(c.key)}
          aria-checked={value === c.value}
          title={t(c.key)}
          className={cn(
            "size-7 rounded-full shadow-swatch",
            value === c.value ? "ring-2 ring-accent-line ring-offset-2 ring-offset-surface" : "ring-1 ring-border",
          )}
          style={{ backgroundColor: c.swatch }}
          onClick={() => onChange(c.value)}
        />
      ))}
      {allowCustom && (
        <label
          htmlFor={customInputId}
          title={t("ink.custom")}
          role="radio"
          aria-checked={isCustom}
          className={cn(
            "size-7 rounded-full shadow-swatch",
            isCustom
              ? "ring-2 ring-accent-line ring-offset-2 ring-offset-surface"
              : "ring-1 ring-border hover:bg-elevated",
          )}
          style={{ backgroundColor: isCustom ? value : "#8b5cf6" }}
        >
          <span className="sr-only">{t("ink.customShort")}</span>
          <input
            id={customInputId}
            type="color"
            className="sr-only"
            value={isCustom ? value : "#8b5cf6"}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
