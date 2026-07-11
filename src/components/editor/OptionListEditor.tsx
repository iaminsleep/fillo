import { Plus, X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n";

export function OptionListEditor({
  options,
  onChange,
  onCommit,
}: {
  options: string[];
  onChange: (next: string[]) => void;

  onCommit?: () => void;
}) {
  const t = useT();
  const rows = useRef<(HTMLInputElement | null)[]>([]);

  const setAt = (index: number, text: string) =>
    onChange(options.map((option, i) => (i === index ? text : option)));

  const add = () => {
    onChange([...options, ""]);

    requestAnimationFrame(() => rows.current[options.length]?.focus());
  };

  return (
    <div className="space-y-1.5">
      {options.map((option, i) => (
        <div key={i} className="flex items-center gap-1">
          <Input
            ref={(el) => {
              rows.current[i] = el;
            }}
            className="h-8"
            value={option}
            aria-label={t("options.item", { n: i + 1 })}
            placeholder={t("options.item", { n: i + 1 })}
            onChange={(e) => setAt(i, e.target.value)}
            onBlur={() => onCommit?.()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (i === options.length - 1) add();
                else rows.current[i + 1]?.focus();
              }
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={t("options.remove", { n: i + 1 })}
            onClick={() => {
              onChange(options.filter((_, at) => at !== i));
              onCommit?.();
            }}
          >
            <X className="size-3.5" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="w-full" onClick={add}>
        <Plus className="size-3.5" />
        {t("options.add")}
      </Button>
    </div>
  );
}
