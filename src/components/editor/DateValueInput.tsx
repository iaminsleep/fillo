import { Input } from "@/components/ui/input";
import { parseFieldDate } from "@/lib/fieldFormat";

export function DateValueInput({
  id,
  value,
  onChange,
  className,
  autoFocus,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  autoFocus?: boolean;
}) {
  const isDate = value === "" || parseFieldDate(value) === value;
  return (
    <Input
      id={id}
      type={isDate ? "date" : "text"}
      className={className}
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        const iso = parseFieldDate(value);
        if (iso && iso !== value) onChange(iso);
      }}
    />
  );
}
