import { useReportError } from "@/sdk/reportError";
import { BookmarkPlus } from "lucide-react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { InkColorPicker } from "@/components/editor/InkColorPicker";
import { PanelToggle } from "@/components/editor/PanelToggle";
import { ContextBoundNote, ContextSection, ContextTabPanel } from "@/components/editor/ContextSection";
import { SignatureField } from "@/components/editor/SignatureField";
import { SECTION_LABEL } from "@/components/layout/Page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fallbackLinePitch, fontSizeFromHeight, heightFromFontSize, maxFontSizeForFieldHeight } from "@/lib/fieldMetrics";
import { isMultilineField } from "@/lib/fillPreview";
import { toTenth } from "@/lib/round";
import { cn } from "@/lib/utils";
import { useAccess } from "@/sdk/instance";
import { useFillo } from "@/sdk/FilloProvider";
import { canDesign, canFill } from "@/sdk/access";
import { userFacingStorageMessage, useStorage } from "@/storage";
import type { FieldType, TemplateField } from "@/types";
import { DateValueInput } from "@/components/editor/DateValueInput";
import { OptionListEditor } from "@/components/editor/OptionListEditor";
import {
  checkboxMarks,
  DATE_FORMAT_EXAMPLE,
  DATE_FORMATS,
  DEFAULT_DATE_FORMAT,
  formatFieldDate,
} from "@/lib/fieldFormat";
import { useLocale, useT, type TKey } from "@/i18n";
import { FieldTypeItems } from "./FieldTypeItems";
import { FieldOptionSelect } from "./FieldOptionSelect";
import {
  AlignToggles,
  FontFamilyFields,
  FontStyleToggles,
} from "@/components/editor/FontFamilyFields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

function PanelSection({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className={cn(SECTION_LABEL, "text-foreground/85")}>{title}</h3>
      {children}
    </section>
  );
}

const PANEL_SECTIONS = "space-y-6";

const DIM_KEYS: Record<"width" | "height", TKey> = {
  width: "properties.dimWidth",
  height: "properties.dimHeight",
};

export function FieldProperties({
  framed = true,
  onCollapse,
}: {
  framed?: boolean;

  onCollapse?: () => void;
} = {}) {
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const updateField = useEditorStore((s) => s.updateField);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const mode = useEditorStore((s) => s.mode);
  const fillValues = useFillStore((s) => s.values);
  const setFillValue = useFillStore((s) => s.setValue);

  const field = pages.flatMap((p) => p.fields).find((f) => f.id === selectedFieldId);

  const access = useAccess();
  const host = Boolean(useFillo().config.context);
  const t = useT();
  const locale = useLocale();
  const fillFontSizeHistoryPushedRef = useRef(false);

  if (mode === "fill") {
    const valueTab = (
      <>
            {field ? (
              <FillValueEditor
                field={field}
                value={fillValues[field.id] ?? ""}
                onChange={(v) => setFillValue(field.id, v)}
              />
            ) : (
              <p className="text-body leading-relaxed text-muted-foreground">
                {t("properties.chooseField")}
              </p>
            )}

            <ContextBoundNote />

            {field && canDesign(access) ? (
              <PanelSection title={t("properties.fieldSection")}>
                <FontFamilyFields
                  key={field.id}
                  value={field.style.font_family}
                  onChange={(value) => {
                    pushHistory();
                    updateField(field.id, { style: { ...field.style, font_family: value } });
                  }}
                />
                <FontStyleToggles
                  style={field.style}
                  onChange={(patch) => {
                    pushHistory();
                    updateField(field.id, { style: { ...field.style, ...patch } });
                  }}
                />
                <FieldRow label={t("properties.size")} htmlFor="fill-field-size">
                  <Input
                    id="fill-field-size"
                    type="number"
                    min={4}
                    step={0.5}
                    className="h-8"
                    value={field.style.font_size}
                    onFocus={() => {
                      if (fillFontSizeHistoryPushedRef.current) return;
                      pushHistory();
                      fillFontSizeHistoryPushedRef.current = true;
                    }}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (!Number.isFinite(next)) return;
                      const max = maxFontSizeForFieldHeight(field.height);
                      if (next > max) {
                        toast.message(t("properties.raiseHeightFirst"));
                        return;
                      }
                      updateField(field.id, { style: { ...field.style, font_size: next } });
                    }}
                    onBlur={() => {
                      fillFontSizeHistoryPushedRef.current = false;
                    }}
                  />
                </FieldRow>
                <AlignToggles
                  value={field.style.align}
                  onChange={(align) => {
                    pushHistory();
                    updateField(field.id, { style: { ...field.style, align } });
                  }}
                />
                <FieldRow label={t("ink.group")}>
                  <InkColorPicker
                    value={field.style.color ?? "black"}
                    allowCustom
                    onChange={(color) => {
                      if (color === "template") return;
                      pushHistory();
                      updateField(field.id, { style: { ...field.style, color } });
                    }}
                  />
                </FieldRow>
              </PanelSection>
            ) : null}
      </>
    );

    return (
      <PanelShell
        framed={framed}
        onCollapse={onCollapse}
        title={t("properties.fillingTitle")}
        subtitle={field ? field.label || field.id : t("properties.draftOnBlank")}
        scrolls={!host}
      >
        {host ? (
          <PanelTabs key="fill" firstLabel={t("properties.valueTitle")} hostTab={<ContextTabPanel />}>
            {valueTab}
          </PanelTabs>
        ) : (
          valueTab
        )}
      </PanelShell>
    );
  }

  if (selectedIds.length > 1) {
    return (
      <PanelShell framed={framed} onCollapse={onCollapse} title={t("properties.several", { count: selectedIds.length })}>
        <SeveralFieldsProperties ids={selectedIds} />
      </PanelShell>
    );
  }

  if (!field) {
    return (
      <PanelShell framed={framed} onCollapse={onCollapse} title={t("properties.title")}>
        <p className="text-body leading-relaxed text-muted-foreground">
          {t("properties.chooseField")}
        </p>
      </PanelShell>
    );
  }

  const commit = <K extends keyof typeof field>(key: K, value: (typeof field)[K]) => {
    pushHistory();
    updateField(field.id, { [key]: value } as Partial<typeof field>);
  };

  const fieldTab = (
    <>
          <PanelSection title={t("properties.fieldSection")}>
            <FieldRow label={t("newField.label")} htmlFor="field-label">
              <Input
                id="field-label"
                value={field.label ?? ""}
                className="h-8"
                onChange={(e) => updateField(field.id, { label: e.target.value })}
                onBlur={(e) => commit("label", e.target.value)}
              />
            </FieldRow>
            <FieldRow label={t("newField.type")}>
              <Select
                value={field.type}
                onValueChange={(type) => {
                  pushHistory();
                  const next = type as FieldType;
                  updateField(field.id, {
                    type: next,
                    multiline: next === "multiline",
                    options:
                      next === "select"
                        ? field.options ?? [t("fieldDefaults.optionYes"), t("fieldDefaults.optionNo")]
                        : field.options,
                  });
                }}
              >
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <FieldTypeItems />
                </SelectContent>
              </Select>
            </FieldRow>
            {field.type === "select" && (
              <FieldRow label={t("newField.options")}>
                <OptionListEditor
                  options={field.options ?? []}
                  onChange={(options) => updateField(field.id, { options })}
                  onCommit={() => pushHistory()}
                />
              </FieldRow>
            )}
            {field.type === "checkbox" && (

              <div className="grid grid-cols-2 gap-2">
                <FieldRow label={t("properties.markOn")} htmlFor="checkbox-mark-on">
                  <Input
                    id="checkbox-mark-on"
                    className="h-8"
                    value={checkboxMarks(field).on}
                    onChange={(e) =>
                      updateField(field.id, { options: [e.target.value, checkboxMarks(field).off] })
                    }
                    onBlur={() => pushHistory()}
                  />
                </FieldRow>
                <FieldRow label={t("properties.markOff")} htmlFor="checkbox-mark-off">
                  <Input
                    id="checkbox-mark-off"
                    className="h-8"
                    placeholder={t("properties.markOffPlaceholder")}
                    value={checkboxMarks(field).off}
                    onChange={(e) =>
                      updateField(field.id, { options: [checkboxMarks(field).on, e.target.value] })
                    }
                    onBlur={() => pushHistory()}
                  />
                </FieldRow>
              </div>
            )}
            {field.type === "date" && (
              <FieldRow label={t("properties.dateFormat")}>
                <Select
                  value={field.date_format ?? DEFAULT_DATE_FORMAT}
                  onValueChange={(next) => {
                    pushHistory();
                    updateField(field.id, { date_format: next });
                  }}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATE_FORMATS.map((format) => (
                      <SelectItem key={format} value={format}>
                        {formatFieldDate(DATE_FORMAT_EXAMPLE, format, locale)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FieldRow>
            )}
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="required">
                {t("properties.required")}
              </Label>
              <Switch
                id="required"
                checked={field.required}
                onCheckedChange={(checked) => {
                  pushHistory();
                  updateField(field.id, { required: checked });
                }}
              />
            </div>
          </PanelSection>

          <PanelSection title={t("properties.appearance")}>

            <FontFamilyFields
              key={field.id}
              value={field.style.font_family}
              onChange={(value) => {
                pushHistory();
                updateField(field.id, { style: { ...field.style, font_family: value } });
              }}
            />
            <FontStyleToggles
              style={field.style}
              onChange={(patch) => {
                pushHistory();
                updateField(field.id, { style: { ...field.style, ...patch } });
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <FieldRow label={t("properties.size")} htmlFor="field-size">
                <Input
                  id="field-size"
                  type="number"
                  min={4}
                  step={0.5}
                  className="h-8"
                  value={field.style.font_size}
                  onChange={(e) => {
                    const font_size = Number(e.target.value);

                    if (isMultilineField(field)) {
                      updateField(field.id, { style: { ...field.style, font_size } });
                      return;
                    }
                    const page = pages.find((p) => p.fields.some((f) => f.id === field.id));
                    const nextH = heightFromFontSize(font_size);
                    const maxH = page ? Math.max(12, page.height - field.y) : nextH;
                    updateField(field.id, {
                      height: Math.min(nextH, maxH),
                      style: { ...field.style, font_size },
                    });
                  }}
                  onBlur={() => pushHistory()}
                />
              </FieldRow>

              {isMultilineField(field) && (
                <FieldRow label={t("properties.lineHeight")} htmlFor="field-line-height">
                  <Input
                    id="field-line-height"
                    type="number"
                    min={0}
                    step={0.5}
                    className="h-8"
                    placeholder={String(toTenth(fallbackLinePitch(field.style.font_size)))}
                    value={field.style.line_height ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      const line_height = raw === "" ? null : Number(raw);
                      updateField(field.id, {
                        style: {
                          ...field.style,
                          line_height: line_height && line_height > 0 ? line_height : null,
                        },
                      });
                    }}
                    onBlur={() => {

                      const typed = field.style.line_height;
                      if (typed != null && toTenth(typed) !== typed) {
                        updateField(field.id, { style: { ...field.style, line_height: toTenth(typed) } });
                      }
                      pushHistory();
                    }}
                  />
                </FieldRow>
              )}
            </div>
            <AlignToggles
              value={field.style.align}
              onChange={(align) => {
                pushHistory();
                updateField(field.id, { style: { ...field.style, align } });
              }}
            />

            <FieldRow label={t("ink.group")}>
              <InkColorPicker
                value={field.style.color ?? "black"}
                allowCustom
                onChange={(color) => {
                  if (color === "template") return;
                  pushHistory();
                  updateField(field.id, {
                    style: { ...field.style, color },
                  });
                }}
              />
            </FieldRow>
          </PanelSection>

          <PanelSection title={t("properties.geometry")}>
            <div className="grid grid-cols-2 gap-2">
              {(["x", "y", "width", "height"] as const).map((key) => (
                <FieldRow
                  key={key}
                  label={key === "x" || key === "y" ? key.toUpperCase() : t(DIM_KEYS[key])}
                  htmlFor={`field-${key}`}
                >
                  <Input
                    id={`field-${key}`}
                    type="number"
                    step="0.1"
                    className="h-8 tabular-nums"
                    value={Number(field[key].toFixed(2))}
                    onChange={(e) => {
                      const value = Number(e.target.value);

                      if (key === "height" && !isMultilineField(field)) {
                        updateField(field.id, {
                          height: value,
                          style: { ...field.style, font_size: fontSizeFromHeight(value) },
                        });
                      } else {
                        updateField(field.id, { [key]: value });
                      }
                    }}
                    onFocus={() => pushHistory()}
                  />
                </FieldRow>
              ))}
            </div>
          </PanelSection>
    </>
  );

  return (
    <PanelShell
      framed={framed}
      onCollapse={onCollapse}
      title={t("properties.title")}
      subtitle={field.label || field.id}
      scrolls={!host}
    >

      {host ? (
        <PanelTabs key="design" firstLabel={t("properties.fieldSection")} hostTab={<ContextSection />}>
          {fieldTab}
        </PanelTabs>
      ) : (
        fieldTab
      )}
    </PanelShell>
  );
}

function FillValueEditor({
  field,
  value,
  onChange,
}: {
  field: TemplateField;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const access = useAccess();
  const storage = useStorage();
  const reportError = useReportError();
  return (

    <fieldset disabled={!canFill(access)} className="space-y-3">
      <h3 className={SECTION_LABEL}>
        {t("properties.valueTitle")}
        {field.required ? t("properties.valueRequired") : ""}
      </h3>
      {field.type === "signature" ? (
        <SignatureField value={value} onChange={onChange} />
      ) : field.type === "checkbox" ? (
        <label className="flex items-center gap-2.5 text-body">
          <Checkbox
            checked={value === "true"}
            onCheckedChange={(checked) => onChange(checked === true ? "true" : "")}
          />
          <span>{field.label || field.id}</span>
        </label>
      ) : field.type === "select" ? (
        <FieldOptionSelect field={field} value={value} onChange={onChange} className="h-8" />
      ) : field.type === "date" ? (
        <DateValueInput className="h-8" value={value} onChange={onChange} />
      ) : field.type === "multiline" || field.multiline ? (
        <Textarea rows={4} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input className="h-8" value={value} onChange={(e) => onChange(e.target.value)} />
      )}

      {field.type !== "checkbox" && field.type !== "signature" && value.trim().length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="px-2 text-muted-foreground"
            onClick={() => {

              const text =
                field.type === "date" ? formatFieldDate(value, field.date_format, locale) : value;
              void storage
                .addSnippet(text, field.id)
                .then(() => toast.success(t("properties.savedAsSnippet")))
                .catch((e) => {
                  toast.error(userFacingStorageMessage(e, t));
                  reportError(e);
                });
            }}
          >
            <BookmarkPlus className="size-3.5" />
            {t("properties.saveAsSnippet")}
          </Button>
        )}
    </fieldset>
  );
}

function PanelTabs({
  firstLabel,
  hostTab,
  children,
}: {
  firstLabel: string;
  hostTab: ReactNode;
  children: ReactNode;
}) {
  const t = useT();

  const [tab, setTab] = useState<"value" | "host">("value");

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as "value" | "host")} className="flex min-h-0 flex-1 flex-col">
      <TabsList className="mx-4 mt-3 grid w-auto shrink-0 grid-cols-2">
        <TabsTrigger value="value" className="min-w-0 truncate">
          {firstLabel}
        </TabsTrigger>

        <TabsTrigger value="host" className="min-w-0 truncate">
          {t("context.title")}
        </TabsTrigger>
      </TabsList>
      <ScrollArea className="min-h-0 flex-1">
        <TabsContent value="value" className={cn("mt-0 px-4 py-4", PANEL_SECTIONS)}>
          {children}
        </TabsContent>
        <TabsContent value="host" className={cn("mt-0 px-4 py-4", PANEL_SECTIONS)}>
          {hostTab}
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

function PanelShell({
  framed,
  onCollapse,
  title,
  subtitle,
  scrolls = true,
  children,
}: {
  framed?: boolean;
  onCollapse?: () => void;
  title: string;

  subtitle?: ReactNode;
  scrolls?: boolean;
  children: ReactNode;
}) {
  return (
    <aside
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden",
        framed
          ? "w-64 shrink-0 border-l border-line bg-surface min-[1440px]:w-72"
          : "w-full",
      )}
    >
      <div className="flex items-start gap-2 border-b border-border py-2.5 pl-4 pr-1.5">
        <div className="min-w-0 flex-1">
          <h2 className={SECTION_LABEL}>{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-body font-medium">{subtitle}</p>}
        </div>
        {onCollapse && <PanelToggle side="right" open onToggle={onCollapse} />}
      </div>
      {scrolls ? (
        <ScrollArea className="min-h-0 flex-1">
          <div className={cn("px-4 py-4", PANEL_SECTIONS)}>{children}</div>
        </ScrollArea>
      ) : (
        children
      )}
    </aside>
  );
}

function shared<T>(fields: TemplateField[], read: (f: TemplateField) => T): T | null {
  if (fields.length === 0) return null;
  const first = read(fields[0]);
  return fields.every((f) => read(f) === first) ? first : null;
}

function SeveralFieldsProperties({ ids }: { ids: string[] }) {
  const t = useT();
  const pages = useEditorStore((s) => s.pages);
  const updateFields = useEditorStore((s) => s.updateFields);
  const pushHistory = useEditorStore((s) => s.pushHistory);

  const picked = new Set(ids);
  const fields = pages.flatMap((p) => p.fields).filter((f) => picked.has(f.id));
  if (fields.length === 0) return null;

  const applyStyle = (patch: Partial<TemplateField["style"]>) => {
    pushHistory();
    updateFields(
      Object.fromEntries(fields.map((f) => [f.id, { style: { ...f.style, ...patch } }])),
    );
  };

  const family = shared(fields, (f) => f.style.font_family);
  const align = shared(fields, (f) => f.style.align);
  const size = shared(fields, (f) => f.style.font_size);
  const colour = shared(fields, (f) => f.style.color ?? "black");
  const required = shared(fields, (f) => f.required);

  return (
    <>
      <p className="text-small text-muted-foreground">{t("properties.severalNote")}</p>

      <FontFamilyFields value={family ?? ""} onChange={(font_family) => applyStyle({ font_family })} />

      <FontStyleToggles
        style={{
          font_weight: shared(fields, (f) => f.style.font_weight) ?? "normal",
          italic: shared(fields, (f) => f.style.italic) ?? false,
          underline: shared(fields, (f) => f.style.underline) ?? false,
          strikethrough: shared(fields, (f) => f.style.strikethrough) ?? false,
        }}
        onChange={applyStyle}
      />

      <FieldRow label={t("properties.size")} htmlFor="several-size">
        <Input
          id="several-size"
          type="number"
          min={4}
          step={0.5}
          className="h-8"
          value={size ?? ""}
          placeholder={t("properties.mixed")}
          onChange={(e) => {
            const font_size = Number(e.target.value);
            if (!Number.isFinite(font_size) || font_size <= 0) return;
            pushHistory();

            updateFields(
              Object.fromEntries(
                fields.map((f) => {
                  const style = { ...f.style, font_size };
                  if (isMultilineField(f)) return [f.id, { style }];
                  const page = pages.find((p) => p.fields.some((x) => x.id === f.id));
                  const maxH = page ? Math.max(12, page.height - f.y) : heightFromFontSize(font_size);
                  return [f.id, { height: Math.min(heightFromFontSize(font_size), maxH), style }];
                }),
              ),
            );
          }}
        />
      </FieldRow>

      <AlignToggles
        value={(align ?? "") as "left" | "center" | "right"}
        onChange={(next) => applyStyle({ align: next })}
      />

      <FieldRow label={t("ink.group")}>
        <InkColorPicker
          value={colour ?? ""}
          onChange={(color) => {
            if (color === "template") return;
            applyStyle({ color });
          }}
          allowCustom
        />
      </FieldRow>

      <FieldRow label={t("properties.required")} htmlFor="several-required">
        <Switch
          id="several-required"
          checked={required ?? false}
          onCheckedChange={(on) => {
            pushHistory();
            updateFields(Object.fromEntries(fields.map((f) => [f.id, { required: on }])));
          }}
        />
      </FieldRow>
    </>
  );
}

function FieldRow({
  label,
  htmlFor,
  children,
}: {
  label: string;

  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
