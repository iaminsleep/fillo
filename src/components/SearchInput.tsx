import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { TKey } from "@/i18n";
import { useT } from "@/i18n";

export function SearchInput({
  value,
  onChange,
  placeholderKey,
  labelKey,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholderKey: TKey;
  labelKey: TKey;
}) {
  const t = useT();
  return (
    <div className="relative w-full max-w-xs">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t(placeholderKey)}
        className="h-10 pl-9 text-body"
        aria-label={t(labelKey)}
      />
    </div>
  );
}
