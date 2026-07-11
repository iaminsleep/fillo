import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { selectOptions } from "@/lib/fieldFormat";
import { useT } from "@/i18n";
import type { TemplateField } from "@/types";

const EMPTY = "__empty";

export function FieldOptionSelect({
  field,
  value,
  onChange,
  id,
  className,
}: {
  field: TemplateField;
  value: string;
  onChange: (value: string) => void;
  id?: string;
  className?: string;
}) {
  const t = useT();
  return (
    <Select
      value={value || EMPTY}
      onValueChange={(next) => onChange(next === EMPTY ? "" : next)}
    >
      <SelectTrigger id={id} className={className}>
        <SelectValue placeholder={t("properties.choosePlaceholder")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={EMPTY}>—</SelectItem>
        {selectOptions(field).map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
