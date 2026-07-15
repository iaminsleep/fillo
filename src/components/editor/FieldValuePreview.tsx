import { SignatureImage } from "@/components/editor/SignatureField";
import { checkboxMark, formatFieldDate } from "@/lib/fieldFormat";
import { cn } from "@/lib/utils";
import {
  alignItemsClass,
  fieldFontSizePx,
  fieldLineHeightPx,
  fieldPadPx,
  isMultilineField,
  type FieldPreviewStyle,
} from "@/lib/fillPreview";
import type { TemplateField } from "@/types";
import { useLocale } from "@/i18n";

export function FieldValuePreview({
  field,
  value,
  scale,
  preview,
}: {
  field: TemplateField;
  value: string;
  scale: number;
  preview: FieldPreviewStyle;
}) {
  const pad = fieldPadPx(scale);
  const locale = useLocale();
  const style = {
    fontFamily: preview.fontFamily,
    fontSize: fieldFontSizePx(field, scale),
    lineHeight: `${fieldLineHeightPx(field, scale)}px`,
    color: preview.color,
    textAlign: preview.textAlign,
    fontWeight: preview.fontWeight,
    fontStyle: preview.fontStyle,
    textDecorationLine: preview.textDecorationLine,
  } as const;

  if (field.type === "signature") {

    return (
      <span
        className={cn(
          "pointer-events-none flex h-full w-full items-end overflow-hidden",
          alignItemsClass(field),
        )}
      >
        {value ? (
          <SignatureImage id={value} className="max-h-full max-w-full object-contain object-bottom" />
        ) : null}
      </span>
    );
  }

  if (field.type === "checkbox") {
    return (
      <span
        className={cn(
          "pointer-events-none flex h-full w-full items-center overflow-hidden leading-none",
          alignItemsClass(field),
        )}
        style={{
          fontFamily: preview.fontFamily,
          fontSize: fieldFontSizePx(field, scale) * 1.1,
          color: preview.color,
          paddingLeft: pad,
          paddingRight: pad,
        }}
      >
        {checkboxMark(field, value === "true")}
      </span>
    );
  }

  if (isMultilineField(field)) {
    return (

      <span
        className="pointer-events-none block h-full w-full overflow-hidden whitespace-pre-wrap break-words"

        style={{ ...style, paddingLeft: pad, paddingRight: pad }}
      >
        {value}
      </span>
    );
  }

  return (

    <span
      className="pointer-events-none flex h-full w-full items-center overflow-hidden"
      style={{ paddingLeft: pad, paddingRight: pad }}
    >

      <span
        className="block w-full overflow-hidden whitespace-pre"

        style={{ ...style, lineHeight: "normal" }}
      >
        {field.type === "date" ? formatFieldDate(value, field.date_format, locale) : value}
      </span>
    </span>
  );
}
