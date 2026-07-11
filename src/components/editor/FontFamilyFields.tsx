import {
  HANDWRITING_FONT_FAMILIES,
  REGULAR_FONT_FAMILIES,
  defaultFontForCategory,
  isHandwritingFont,
  type FontFamilyValue,
  type FieldStyle,
} from "@/types";
import { useEffect, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Strikethrough, Trash2, Underline, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n";
import { useCustomFonts } from "@/lib/useCustomFonts";
import { previewFontFamily } from "@/lib/fillPreview";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type FontCategory = "regular" | "handwriting" | "custom";

function categoryOf(family: string): FontCategory {
  if (family.startsWith("custom:")) return "custom";
  return isHandwritingFont(family) ? "handwriting" : "regular";
}

function CustomFontPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (family: string) => void;
}) {
  const t = useT();
  const { fonts, add, remove } = useCustomFonts();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-1.5">
      <Label>{t("typography.customFont")}</Label>
      {fonts.length === 0 ? (
        <p className="text-micro text-muted-foreground">{t("typography.noCustomFonts")}</p>
      ) : (
        <ul className="space-y-1">
          {fonts.map((f) => (
            <li key={f.id} className="flex items-center gap-1">
              <button
                type="button"
                className={
                  "min-w-0 flex-1 truncate rounded-md px-2 py-1 text-left text-body " +
                  (value === f.family ? "selected-control" : "hover:bg-elevated")
                }
                style={{ fontFamily: previewFontFamily(f.family) }}
                onClick={() => onChange(f.family)}
              >
                {f.name}
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-7"
                aria-label={t("typography.deleteFont", { name: f.name })}
                onClick={() => void remove(f.id)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="size-3.5" />
        {t("typography.uploadFont")}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".ttf,.otf,font/ttf,font/otf,application/x-font-ttf"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const font = await add(file);
          onChange(font.family);
        }}
      />
    </div>
  );
}

export function FontFamilyFields({
  value,
  onChange,
  compact = true,
}: {
  value: string;
  onChange: (family: string) => void;
  compact?: boolean;
}) {

  const t = useT();
  const [category, setCategory] = useState<FontCategory>(() => categoryOf(value));

  useEffect(() => {
    const actual = categoryOf(value);
    setCategory((current) => (current === "custom" && actual !== "custom" ? current : actual));
  }, [value]);
  const fonts = category === "handwriting" ? HANDWRITING_FONT_FAMILIES : REGULAR_FONT_FAMILIES;
  const currentInCategory = fonts.some((f) => f.value === value);
  const displayValue = currentInCategory ? value : fonts[0].value;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>{t("typography.style")}</Label>
        <Select
          value={category}
          onValueChange={(next: FontCategory) => {
            setCategory(next);

            if (next !== "custom") onChange(defaultFontForCategory(next));
          }}
        >
          <SelectTrigger className={compact ? "h-8" : undefined}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="regular">{t("font.category.regular")}</SelectItem>
            <SelectItem value="handwriting">{t("font.category.handwriting")}</SelectItem>
            <SelectItem value="custom">{t("font.category.custom")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {category === "custom" ? (
        <CustomFontPicker value={value} onChange={onChange} />
      ) : (
        <div className="space-y-1.5">
          <Label>{t("typography.font")}</Label>
          <Select value={displayValue} onValueChange={(v) => onChange(v as FontFamilyValue)}>
            <SelectTrigger className={compact ? "h-8" : undefined}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {fonts.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {t(f.key)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

export function FillFontOverrideFields({
  value,
  onChange,
}: {
  value: string;
  onChange: (family: string) => void;
}) {
  const t = useT();
  const overriding = value !== "template";

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>{t("typography.fillFont")}</Label>
        <Select
          value={overriding ? "own" : "template"}
          onValueChange={(next) => onChange(next === "template" ? "template" : "handwriting")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="template">{t("common.asInTemplate")}</SelectItem>
            <SelectItem value="own">{t("typography.chooseAnother")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {overriding && <FontFamilyFields value={value} onChange={onChange} compact={false} />}
    </div>
  );
}

export function AlignToggles({
  value,
  onChange,
}: {
  value: "left" | "center" | "right";
  onChange: (align: "left" | "center" | "right") => void;
}) {
  const t = useT();
  const options = [
    { key: "left" as const, icon: AlignLeft, label: t("typography.alignLeft") },
    { key: "center" as const, icon: AlignCenter, label: t("typography.alignCenter") },
    { key: "right" as const, icon: AlignRight, label: t("typography.alignRight") },
  ];
  return (
    <div className="space-y-1.5">
      <Label>{t("typography.align")}</Label>
      <div className="flex gap-1">
        {options.map(({ key, icon: Icon, label }) => (
          <Button
            key={key}
            type="button"
            variant={value === key ? "selected" : "ghost"}
            size="icon-sm"
            aria-label={label}
            aria-pressed={value === key}
            title={label}
            onClick={() => onChange(key)}
          >
            <Icon className="size-3.5" />
          </Button>
        ))}
      </div>
    </div>
  );
}

export function FontStyleToggles({
  style,
  onChange,
}: {
  style: { font_weight: "normal" | "bold"; italic?: boolean; underline?: boolean; strikethrough?: boolean };
  onChange: (patch: Partial<FieldStyle>) => void;
}) {
  const t = useT();
  const toggle = (
    key: "bold" | "italic" | "underline" | "strikethrough",
    on: boolean,
    icon: React.ReactNode,
    label: string,
    disabled = false,
    title?: string,
  ) => (
    <Button
      type="button"
      variant={on ? "selected" : "ghost"}
      size="icon-sm"
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      title={title ?? label}
      onClick={() =>
        onChange(
          key === "bold" ? { font_weight: on ? "normal" : "bold" } : ({ [key]: !on } as Partial<FieldStyle>),
        )
      }
    >
      {icon}
    </Button>
  );

  return (
    <div className="space-y-1.5">
      <Label>{t("typography.weight")}</Label>
      <div className="flex gap-1">

        {toggle("bold", style.font_weight === "bold", <Bold className="size-3.5" />, t("typography.bold"))}
        {toggle("italic", Boolean(style.italic), <Italic className="size-3.5" />, t("typography.italic"))}
        {toggle("underline", Boolean(style.underline), <Underline className="size-3.5" />, t("typography.underline"))}
        {toggle(
          "strikethrough",
          Boolean(style.strikethrough),
          <Strikethrough className="size-3.5" />,
          t("typography.strikethrough"),
        )}
      </div>
    </div>
  );
}
