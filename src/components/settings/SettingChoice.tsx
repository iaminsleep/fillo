import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SettingHeading } from "@/components/settings/SettingHeading";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;

  hint: ReactNode;

  disabled?: boolean;
}

export function SettingChoice<T extends string>({
  label,
  icon,
  value,
  options,
  onChange,
}: {
  label: string;
  icon: LucideIcon;
  value: T;
  options: ChoiceOption<T>[];
  onChange?: (value: T) => void;
}) {
  const base = cn(
    "flex h-8 items-center justify-center rounded-sm px-3 text-ui font-medium",
    "transition-colors disabled:cursor-default",
  );
  const on = "selected-control";
  const off = "text-muted-foreground";

  return (
    <section className="space-y-1.5">
      <SettingHeading icon={icon}>{label}</SettingHeading>
      <div
        className="inline-flex items-center gap-1 rounded-md border border-line bg-elevated p-1"
        role="group"
        aria-label={label}
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Tooltip key={option.value}>
              <TooltipTrigger asChild>

                <span className="inline-flex">
                  <button
                    type="button"
                    className={cn(
                      base,
                      active ? on : off,
                      onChange && !option.disabled && !active && "hover:bg-elevated hover:text-foreground",

                      !active && (!onChange || option.disabled) && "opacity-45",
                    )}
                    aria-pressed={active}
                    disabled={!onChange || option.disabled}
                    onClick={() => onChange?.(option.value)}
                  >
                    {option.label}
                  </button>
                </span>
              </TooltipTrigger>
              <TooltipContent>{option.hint}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </section>
  );
}
