import { DateValueInput } from "@/components/editor/DateValueInput";
import { SignatureField } from "@/components/editor/SignatureField";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { TemplateField } from "@/types";
import { useT } from "@/i18n";
import { FieldOptionSelect } from "./FieldOptionSelect";

export function FieldValueControl({
  field,
  value,
  onChange,
  autoFocus,
  rows = 3,
  hideLabel = false,
}: {
  field: TemplateField;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  rows?: number;

  hideLabel?: boolean;
}) {
  const label = field.label || field.id;
  const id = `field-value-${field.id}`;

  if (field.type === "signature") {
    return (
      <div className="space-y-1.5">
        <Label className={cn("text-foreground", hideLabel && "sr-only")}>
          {label}
          {field.required && <RequiredMark />}
        </Label>
        <SignatureField value={value} onChange={onChange} />
      </div>
    );
  }

  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2.5 text-body">
        <Checkbox
          id={id}
          checked={value === "true"}
          onCheckedChange={(checked) => onChange(checked === true ? "true" : "")}
        />
        <span>
          {label}
          {field.required && <RequiredMark />}
        </span>
      </label>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className={cn("text-foreground", hideLabel && "sr-only")}>
        {label}
        {field.required && <RequiredMark />}
      </Label>
      {field.type === "date" ? (
        <DateValueInput id={id} value={value} autoFocus={autoFocus} onChange={onChange} />
      ) : field.type === "select" ? (
        <FieldOptionSelect field={field} value={value} onChange={onChange} id={id} />
      ) : field.type === "multiline" || field.multiline ? (
        <Textarea
          id={id}
          rows={rows}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <Input
          id={id}
          type="text"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

export function RequiredMark() {
  const t = useT();
  return (
    <span className="ml-1 text-accent-ink" aria-label={t("fill.requiredMark")}>
      *
    </span>
  );
}
