import { Eye, Link2, Link2Off } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SECTION_LABEL } from "@/components/layout/Page";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { canDesign } from "@/sdk/access";
import { CONTEXT_DRAG_TYPE } from "@/sdk/contextDrag";
import { useFillo } from "@/sdk/FilloProvider";
import { useAccess } from "@/sdk/instance";
import { keyFor } from "@/sdk/contextValues";
import { betterFieldType } from "@/lib/keyTypeFit";
import { useContextRecords, useContextSchema, useContextValues } from "@/sdk/useHostContext";
import { useSubjectSwitch } from "@/sdk/useSubjectSwitch";
import type { ContextKey, ContextSchema } from "@/sdk/context";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { FIELD_TYPE_KEYS, type TemplateField } from "@/types";

export function ContextSection() {
  const t = useT();
  const configured = Boolean(useFillo().config.context);
  const access = useAccess();
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const updateField = useEditorStore((s) => s.updateField);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const saveDraft = useEditorStore((s) => s.saveDraft);
  const { schema, error: schemaError } = useContextSchema();

  const field = pages.flatMap((p) => p.fields).find((f) => f.id === selectedFieldId) ?? null;
  const source = field?.source?.kind === "context" ? field.source : null;
  const boundKey = source ? keyFor(schema, source) : null;

  if (!configured) return null;

  const bind = (key: ContextKey) => {
    if (!field) return;
    pushHistory();
    updateField(field.id, {
      source: { kind: "context", entity: key.kind, key: key.key },
    });
    void saveDraft();
  };

  const unbind = () => {
    if (!field) return;
    pushHistory();
    updateField(field.id, { source: null });
    void saveDraft();
  };

  return (
    <section className="space-y-3">

      {schemaError && (
        <p className="text-body leading-relaxed text-muted-foreground">
          {t("context.loadFailed", {
            error: schemaError || t("context.fetchFailed"),
          })}
        </p>
      )}

      {source && (
        <>
          <BoundRow
            keyEntry={boundKey}
            rawKey={source.key}
            canUnbind={canDesign(access)}
            onUnbind={unbind}
          />
          {field && canDesign(access) && <TypeOffer field={field} keyEntry={boundKey} />}
        </>
      )}

      <CataloguePanel
        keys={schema?.keys ?? []}
        field={field}
        boundKeyName={boundKey?.key ?? source?.key ?? null}
        canBind={canDesign(access)}
        onBind={bind}
        onUnbind={unbind}
      />
    </section>
  );
}

function BoundRow({
  keyEntry,
  rawKey,
  canUnbind,
  onUnbind,
}: {
  keyEntry: ContextKey | null;
  rawKey: string;
  canUnbind: boolean;
  onUnbind: () => void;
}) {
  const t = useT();
  return (
    <div className="flex items-start gap-2 rounded-md border border-border bg-elevated/50 px-2 py-1.5">
      <div className="min-w-0 flex-1">
        {keyEntry ? (
          <p className="truncate text-body">{t("context.boundTo", { field: keyEntry.label })}</p>
        ) : (
          <>

            <p className="text-body text-muted-foreground">{t("context.unknownKey")}</p>
            <p className="truncate tabular-nums text-micro text-muted-foreground">{rawKey}</p>
          </>
        )}
      </div>
      {canUnbind && (
        <Button type="button" variant="ghost" size="sm" className="h-7" onClick={onUnbind}>
          {t("context.unbindShort")}
        </Button>
      )}
    </div>
  );
}

export function ContextBoundNote() {
  const configured = Boolean(useFillo().config.context);
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const { schema } = useContextSchema();

  const field = pages.flatMap((p) => p.fields).find((f) => f.id === selectedFieldId) ?? null;
  const source = field?.source?.kind === "context" ? field.source : null;
  if (!configured || !source) return null;

  return (
    <BoundRow
      keyEntry={keyFor(schema, source)}
      rawKey={source.key}
      canUnbind={false}
      onUnbind={() => {}}
    />
  );
}

function TypeOffer({ field, keyEntry }: { field: TemplateField; keyEntry: ContextKey | null }) {
  const t = useT();
  const updateField = useEditorStore((s) => s.updateField);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const saveDraft = useEditorStore((s) => s.saveDraft);

  const better = betterFieldType(field, keyEntry);
  if (!better) return null;

  return (
    <div className="flex items-center gap-2 px-2">
      <p className="min-w-0 flex-1 text-micro leading-relaxed text-muted-foreground">
        {t("context.typeMismatch")}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 shrink-0"
        onClick={() => {
          pushHistory();
          updateField(field.id, { type: better, multiline: better === "multiline" });
          void saveDraft();
        }}
      >
        {t("context.typeMismatchFix", { type: t(FIELD_TYPE_KEYS[better]) })}
      </Button>
    </div>
  );
}

function spokenName(key: ContextKey): string {
  return key.group ? `${key.group} · ${key.label}` : key.label;
}

function groupsOf(keys: ContextKey[]): { group?: string; keys: ContextKey[] }[] {
  const groups = new Map<string, ContextKey[]>();
  for (const key of keys) {
    const name = key.group ?? "";
    const found = groups.get(name);
    if (found) found.push(key);
    else groups.set(name, [key]);
  }
  const ungrouped = groups.get("");
  groups.delete("");
  return [
    ...(ungrouped ? [{ keys: ungrouped }] : []),
    ...[...groups].map(([group, inGroup]) => ({ group, keys: inGroup })),
  ];
}

function CataloguePanel({
  keys,
  field,
  boundKeyName,
  canBind,
  onBind,
  onUnbind,
}: {
  keys: ContextKey[];
  field: TemplateField | null;
  boundKeyName: string | null;
  canBind: boolean;
  onBind: (key: ContextKey) => void;
  onUnbind: () => void;
}) {
  const t = useT();
  if (keys.length === 0) {
    return <p className="text-body text-muted-foreground">{t("context.noKeys")}</p>;
  }

  return (
    <>
      {groupsOf(keys).map(({ group, keys: inGroup }) => (
        <div key={group ?? ""} className="space-y-1">

          {group && <p className={cn(SECTION_LABEL, "px-2 pt-1")}>{group}</p>}
          <ul className="space-y-1">
            {inGroup.map((key) => (
              <li
                key={`${key.kind}.${key.key}`}
                className="flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-elevated/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body">{key.label}</p>

                  <p className="truncate text-micro text-muted-foreground">
                    {key.example ? t("context.example", { example: key.example }) : key.key}
                  </p>
                </div>
                {canBind && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={!field}
                    aria-label={
                      boundKeyName === key.key
                        ? t("context.unbind", {
                            target: field?.label ?? "",
                            field: spokenName(key),
                          })
                        : t("context.bind", {
                            target: field?.label ?? "",
                            field: spokenName(key),
                          })
                    }
                    title={
                      boundKeyName === key.key ? t("context.boundHint") : t("context.bindHint")
                    }
                    onClick={() => (boundKeyName === key.key ? onUnbind() : onBind(key))}
                    className={cn(boundKeyName === key.key && "text-accent-ink")}
                  >
                    {boundKeyName === key.key ? (
                      <Link2Off className="size-4" />
                    ) : (
                      <Link2 className="size-4" />
                    )}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!field && (
        <p className="text-micro leading-relaxed text-muted-foreground">
          {t("context.chooseFieldToBind")}
        </p>
      )}
    </>
  );
}

export function ContextTabPanel() {
  const t = useT();
  const configured = Boolean(useFillo().config.context);
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const subjects = useFillStore((s) => s.subjects);
  const setFillValue = useFillStore((s) => s.setValue);
  const { schema, error: schemaError } = useContextSchema();
  const { values } = useContextValues(subjects);

  const field = pages.flatMap((p) => p.fields).find((f) => f.id === selectedFieldId) ?? null;
  const schemaKeys = schema?.keys ?? [];
  const kinds = [...new Set(schemaKeys.map((key) => key.kind))];
  const chosen = schemaKeys.filter((key) => subjects[key.kind]);

  if (!configured) return null;

  return (
    <>
      {schemaError && (
        <p className="text-body leading-relaxed text-muted-foreground">
          {t("context.loadFailed", {
            error: schemaError || t("context.fetchFailed"),
          })}
        </p>
      )}

      {kinds.map((kind) => (
        <SubjectSelect key={kind} kind={kind} pick={pickFor(schema, kind)} />
      ))}

      {chosen.length === 0 ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          {t("context.nothingOffered")}
        </p>
      ) : (
        groupsOf(chosen).map(({ group, keys }) => (
          <div key={group ?? ""} className="space-y-1">

            {group && <p className={cn(SECTION_LABEL, "px-2 pt-1")}>{group}</p>}
            <ul className="space-y-1">
              {keys.map((key) => (
                <ContextRow
                  key={`${key.kind}.${key.key}`}
                  entry={key}
                  value={values[key.kind]?.[key.key] ?? ""}
                  targetName={field ? field.label || field.id : null}
                  onInsert={() => field && setFillValue(field.id, values[key.kind]?.[key.key] ?? "")}
                />
              ))}
            </ul>
          </div>
        ))
      )}

      {chosen.length > 0 && !field && (
        <p className="text-micro leading-relaxed text-muted-foreground">
          {t("context.chooseFieldOrDrag")}
        </p>
      )}
    </>
  );
}

function pickFor(schema: ContextSchema | null, kind: string): "list" | "search" | undefined {
  return schema?.kinds.find((info) => info.kind === kind)?.pick;
}

function SubjectSelect({ kind, pick }: { kind: string; pick?: "list" | "search" }) {
  const t = useT();
  const { items, hasMore, more, search, setSearch } = useContextRecords(kind);
  const subjects = useFillStore((s) => s.subjects);
  const switchSubject = useSubjectSwitch();

  const chosen = items.find((item) => item.id === subjects[kind]);

  const waiting = pick === "search" && search.trim().length < 2;
  const shown = waiting ? [] : items;

  return (
    <div className="space-y-1.5">
      <label className="block text-micro text-muted-foreground">{t("context.subject")}</label>
      <Select
        value={subjects[kind] ?? ""}
        onValueChange={(id) => {
          const entity = items.find((item) => item.id === id);
          if (entity) switchSubject(kind, entity.id, entity.label);
        }}
      >
        <SelectTrigger className="h-8">
          <SelectValue placeholder={t("context.chooseRecord")}>{chosen?.label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <div className="p-1">
            <Input
              className="h-7"
              value={search}
              placeholder={t("context.searchRecords")}
              onChange={(e) => setSearch(e.target.value)}

              onKeyDown={(e) => e.stopPropagation()}
            />
          </div>
          {waiting && (
            <p className="px-2 py-1.5 text-micro text-muted-foreground">
              {t("context.typeToSearch")}
            </p>
          )}
          {shown.map((entity) => (
            <SelectItem key={entity.id} value={entity.id}>
              {entity.hint ? `${entity.label} · ${entity.hint}` : entity.label}
            </SelectItem>
          ))}
          {!waiting && hasMore && (
            <Button type="button" variant="ghost" size="sm" className="w-full" onClick={more}>
              {t("context.more")}
            </Button>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

function ContextRow({
  entry,
  value,
  targetName,
  onInsert,
}: {
  entry: ContextKey;
  value: string;

  targetName: string | null;
  onInsert: () => void;
}) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const hidden = Boolean(entry.sensitive) && !revealed;
  const empty = value === "";

  return (
    <li
      draggable={!empty}
      onDragStart={(e) => {

        e.dataTransfer.setData(CONTEXT_DRAG_TYPE, JSON.stringify({ key: entry.key, value }));
        e.dataTransfer.setData("text/plain", value);
        e.dataTransfer.effectAllowed = "copy";
      }}
      className={cn(
        "group flex items-center gap-1.5 rounded-md px-2 py-1.5",
        "border border-transparent transition-colors",
        empty ? "opacity-60" : "cursor-grab hover:border-border hover:bg-elevated/60",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-micro text-muted-foreground">{entry.label}</p>
        <p className="truncate text-body">{empty ? "—" : hidden ? "••••••" : value}</p>
      </div>

      {hidden && !empty && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("context.reveal", { field: spokenName(entry) })}
          onClick={() => setRevealed(true)}
        >
          <Eye className="size-4" />
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 shrink-0"
        disabled={!targetName || empty}
        aria-label={
          targetName
            ? t("context.insertInto", {
                field: spokenName(entry),
                target: targetName,
              })
            : t("context.insert", { field: spokenName(entry) })
        }
        title={
          targetName ? t("context.copyInto", { target: targetName }) : t("context.chooseFieldFirst")
        }
        onClick={onInsert}
      >
        {t("context.insertShort")}
      </Button>
    </li>
  );
}
