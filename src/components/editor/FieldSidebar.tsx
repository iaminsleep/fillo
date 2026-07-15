import { ChevronDown, ChevronRight, Copy, Plus, Trash2, X } from "lucide-react";
import { useEditorStore, useEditorStoreApi, useFillStore } from "@/stores/StoreProvider";
import { candidateVisible } from "@/stores/editorStore";
import { memo, useEffect, useRef, useState, useMemo, type PointerEvent } from "react";
import { CandidateActions } from "@/components/editor/CandidateActions";
import { SECTION_LABEL } from "@/components/layout/Page";
import { PageThumbnails } from "@/components/editor/PageThumbnails";
import { PanelToggle } from "@/components/editor/PanelToggle";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fieldEntriesInReadingOrder } from "@/lib/fieldOrder";
import { confidenceShortKey } from "@/lib/confidence";
import { isFieldFilled } from "@/lib/fillPreview";
import { FIELD_TYPE_KEYS, HIGH_CONFIDENCE } from "@/types";
import { useT } from "@/i18n";
import type { CandidateFilter, TemplateField } from "@/types";
import { fieldDisplayName, useFieldNaming } from "@/lib/fieldNaming";
import { cn } from "@/lib/utils";
import { useGoToField } from "@/lib/goToField";

const MAX_LISTED_CANDIDATES = 120;
const SPLITTER_HEIGHT = 12;

export type SidebarHalves = "both" | "pages" | "fields";

export function FieldSidebar({
  pdfUrl,
  pageActions,
  show = "both",
  framed = true,
  onCollapse,
}: {
  pdfUrl: string;

  show?: SidebarHalves;

  framed?: boolean;

  onCollapse?: () => void;

  pageActions?: {
    onDelete: (page: number) => void;
    onDuplicate: (page: number) => void;
    onRotate: (page: number, degrees: number) => void;
    onMove: (from: number, to: number) => void;
  };
}) {
  const t = useT();
  const naming = useFieldNaming();
  const asideRef = useRef<HTMLElement | null>(null);
  const pages = useEditorStore((s) => s.pages);
  const currentPage = useEditorStore((s) => s.currentPage);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage);
  const deleteField = useEditorStore((s) => s.deleteField);
  const deleteAllFields = useEditorStore((s) => s.deleteAllFields);
  const duplicateField = useEditorStore((s) => s.duplicateField);
  const mode = useEditorStore((s) => s.mode);
  const candidates = useEditorStore((s) => s.candidates);
  const candidateFilter = useEditorStore((s) => s.candidateFilter);
  const setCandidateFilter = useEditorStore((s) => s.setCandidateFilter);
  const acceptCandidate = useEditorStore((s) => s.acceptCandidate);
  const dismissCandidate = useEditorStore((s) => s.dismissCandidate);
  const acceptAllCandidates = useEditorStore((s) => s.acceptAllCandidates);
  const dismissAllCandidates = useEditorStore((s) => s.dismissAllCandidates);

  const removeFillValue = useFillStore((s) => s.removeValue);
  const requestFocus = useFillStore((s) => s.requestFocus);

  const thumbs = useMemo(
    () => pages.map((p) => ({ page: p.page, fieldCount: p.fields.length })),
    [pages],
  );
  const pageFields = pages.find((p) => p.page === currentPage)?.fields ?? [];
  type OrderedItem = { field: TemplateField; page: number };

  const orderedFields = useMemo<OrderedItem[]>(() => fieldEntriesInReadingOrder(pages), [pages]);
  const orderedFieldsByPage = useMemo<Array<[number, OrderedItem[]]>>(() => {
    const map = new Map<number, OrderedItem[]>();
    for (const item of orderedFields) {
      const arr = map.get(item.page) ?? [];
      arr.push(item);
      map.set(item.page, arr);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [orderedFields]);

  const [wholeDocumentListed, setWholeDocumentListed] = useState(false);
  useEffect(() => {
    if (mode !== "fill") {
      setWholeDocumentListed(false);
      return;
    }
    const raf = requestAnimationFrame(() => setWholeDocumentListed(true));
    return () => cancelAnimationFrame(raf);
  }, [mode]);
  const listedFieldsByPage = wholeDocumentListed
    ? orderedFieldsByPage
    : orderedFieldsByPage.filter(([p]) => p === currentPage);

  const visibleCandidates = candidates.filter((c) => candidateVisible(c, candidateFilter));

  const listedCandidates = useMemo(() => {
    const here = visibleCandidates.filter((c) => c.page === currentPage);
    const elsewhere = visibleCandidates.filter((c) => c.page !== currentPage);
    return [...here, ...elsewhere].slice(0, MAX_LISTED_CANDIDATES);
  }, [visibleCandidates, currentPage]);
  const notListed = visibleCandidates.length - listedCandidates.length;
  const hasSuggestions = mode === "design" && candidates.length > 0;
  const [pagesHeight, setPagesHeight] = useState<number | null>(null);

  const [fieldsCollapsed, setFieldsCollapsed] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sidebarHeight, setSidebarHeight] = useState(0);

  const minPagesHeight = 32;

  const maxPagesHeight =
    sidebarHeight > 0
      ? Math.max(0, sidebarHeight - SPLITTER_HEIGHT)
      : 10_000;

  const minSplitHeight = Math.min(minPagesHeight, maxPagesHeight);
  const initialSplitHeight = Math.min(420, maxPagesHeight - (hasSuggestions ? 200 : 60));
  const splitHeight = Math.min(maxPagesHeight, Math.max(minSplitHeight, pagesHeight ?? initialSplitHeight));
  useEffect(() => {
    const el = asideRef.current;
    if (!el) return;
    const update = () => setSidebarHeight(el.clientHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const both = show === "both";
  const showPages = both || show === "pages";
  const showFields = both || show === "fields";

  const folded = both && fieldsCollapsed;
  const fieldsHiddenBySplit = both && !folded && sidebarHeight > 0 && splitHeight === maxPagesHeight;

  return (
    <aside
      ref={asideRef}
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden",
        framed
          ?

            "w-56 shrink-0 border-r border-line bg-surface min-[1440px]:w-64"
          : "w-full",
      )}
    >
      {showPages && (
      <div
        className={cn("flex min-h-0 flex-col", both && !folded ? "shrink-0" : "flex-1")}
        style={both && !folded ? { height: splitHeight } : undefined}
      >
        <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line pl-3 pr-1.5">
          <h2 className={cn("flex-1", SECTION_LABEL)}>{t("sidebar.pages")}</h2>
          {onCollapse && <PanelToggle side="left" open onToggle={onCollapse} />}
        </div>
        <ScrollArea className="min-h-0 flex-1 px-2 py-2">
          <PageThumbnails
            url={pdfUrl}
            pages={thumbs}
            currentPage={currentPage}
            onSelect={setCurrentPage}
            actions={mode === "design" ? pageActions : undefined}
            compact
          />
        </ScrollArea>
      </div>
      )}

      {both && !folded && (
        <SidebarSplitter
          label={t("sidebar.separator")}
          value={splitHeight}
          onChange={setPagesHeight}
          min={minSplitHeight}
          max={maxPagesHeight}
        />
      )}

      {showFields && !fieldsHiddenBySplit && (
      <div
        className={cn("flex min-h-0 flex-col overflow-hidden", folded ? "shrink-0 border-t border-border" : "flex-1")}
      >
        <button
          type="button"
          className={cn(
            "flex h-9 shrink-0 items-center justify-between gap-2 border-y border-line px-3 text-left transition-colors",
            both ? "hover:bg-elevated/60" : "cursor-default",
          )}
          aria-expanded={!folded}
          disabled={!both}
          onClick={() => both && setFieldsCollapsed((v) => !v)}
        >
          <h2 className={cn("truncate", SECTION_LABEL)}>
            {hasSuggestions
              ? t("sidebar.suggestions", {
                  shown: visibleCandidates.length,
                  total: candidates.length,
                })
              : mode === "fill"
                ? t("sidebar.formFields")
                : t("sidebar.pageFields", { page: currentPage })}
          </h2>
          {both &&
            (folded ? (
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            ))}
        </button>
        {!folded && (
          <>

          {hasSuggestions ? (
            <>
              <div className="shrink-0 px-3 py-2">
                <Select
                  value={candidateFilter}
                  onValueChange={(v) => setCandidateFilter(v as CandidateFilter)}
                >
                  <SelectTrigger className="mt-2 h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("sidebar.filterAll")}</SelectItem>
                    <SelectItem value="high">{t("sidebar.filterHigh")}</SelectItem>
                    <SelectItem value="review">{t("sidebar.filterReview")}</SelectItem>
                  </SelectContent>
                </Select>
                <div className="mt-2 grid grid-cols-1 gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => acceptAllCandidates(naming)}
                  >
                    <Plus className="size-3.5" />
                    {t("sidebar.acceptAll")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => dismissAllCandidates()}
                  >
                    <X className="size-3.5" />
                    {t("sidebar.dismissAll")}
                  </Button>
                </div>
              </div>
              <ScrollArea className="min-h-0 flex-1">
                <ul className="space-y-1 px-2 pb-3 pt-2">
                  {listedCandidates.map((c) => (
                    <li
                      key={c.id}
                      className={cn(
                        "rounded-md px-2 py-2 text-small",
                        c.confidence >= HIGH_CONFIDENCE ? "bg-elevated/50" : "bg-destructive/10",
                      )}
                    >
                      <button type="button" className="block w-full text-left" onClick={() => setCurrentPage(c.page)}>
                        <span className="block truncate">{fieldDisplayName(c.label, c.suggested_id, naming)}</span>
                        <span className="text-micro text-muted-foreground">
                          {t("sidebar.candidatePage", { page: c.page })} ·{" "}
                          {t(confidenceShortKey(c.confidence))}
                        </span>
                      </button>
                      <CandidateActions
                        layout="list"
                        className="mt-1.5"
                        onAccept={() => acceptCandidate(c.id, naming)}
                        onDismiss={() => dismissCandidate(c.id)}
                      />
                    </li>
                  ))}
                  {notListed > 0 && (
                    <li className="px-2 py-2 text-micro text-muted-foreground">
                      {t("sidebar.moreElsewhere", { count: notListed })}
                    </li>
                  )}
                </ul>
              </ScrollArea>
            </>
          ) : (
            <>

            {mode === "design" && orderedFields.length > 0 && (
              <div className="shrink-0 px-3 py-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 className="size-3.5" />
                  {t("sidebar.deleteAllFields")}
                </Button>
              </div>
            )}
            <ScrollArea className="min-h-0 flex-1">
              {mode === "fill" ? (
                orderedFields.length === 0 ? (
                  <p className="px-3 py-3 text-small text-muted-foreground">{t("sidebar.noFields")}</p>
                ) : (
                  <div className="space-y-3 px-2 py-2">
                    {listedFieldsByPage.map(([page, items]) => (
                      <div key={page} className="space-y-1">
                        <div className={cn("px-2", SECTION_LABEL)}>
                          {t("sidebar.pageShort", { page })}
                        </div>
                        <ul className="space-y-0.5">
                          {items.map(({ field }) => (
                            <FieldRow
                              key={field.id}
                              field={field}
                              page={page}
                              selected={selectedIds.includes(field.id)}
                              mode={mode}
                              duplicateField={duplicateField}
                              deleteField={deleteField}
                              requestFocus={requestFocus}
                              removeFillValue={removeFillValue}
                            />
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )
              ) : (

                <ul className="space-y-0.5 px-2 py-2">
                  {pageFields.map((f) => (
                    <FieldRow
                      key={f.id}
                      field={f}
                      page={currentPage}
                      selected={selectedIds.includes(f.id)}
                      mode={mode}
                      duplicateField={duplicateField}
                      deleteField={deleteField}
                      requestFocus={requestFocus}
                      removeFillValue={removeFillValue}
                    />
                  ))}
                </ul>
              )}
            </ScrollArea>
            </>
          )}
          </>
        )}
      </div>
      )}

      <ConfirmDeleteDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title={t("sidebar.confirmClearTitle")}
        description={t("sidebar.confirmClearBody", { count: orderedFields.length })}
        confirmLabel={t("sidebar.confirmClearAction")}
        onConfirm={() => {
          deleteAllFields();
          setConfirmClear(false);
        }}
      />

    </aside>
  );
}

function SidebarSplitter({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (height: number) => void;
  min: number;
  max: number;
}) {
  const dragRef = useRef<{ startY: number; startH: number } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startH: value };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    onChange(Math.min(max, Math.max(min, drag.startH + (e.clientY - drag.startY))));
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {

    }
  };

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      style={{ height: SPLITTER_HEIGHT }}
      className="group flex shrink-0 cursor-row-resize touch-none items-center justify-center border-y border-border bg-surface hover:bg-elevated"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          onChange(Math.max(min, value - 16));
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          onChange(Math.min(max, value + 16));
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          onChange(e.key === "Home" ? min : max);
        }
      }}
    >
      <span className="h-0.5 w-8 rounded-full bg-border group-hover:bg-accent-line" />
    </div>
  );
}

const FieldRow = memo(function FieldRow({
  field,
  page,
  selected,
  mode,
  duplicateField,
  deleteField,
  requestFocus,
  removeFillValue,
}: {
  field: TemplateField;
  page: number;
  selected: boolean;
  mode: string;
  duplicateField: (id: string) => void;
  deleteField: (id: string) => void;
  requestFocus: (id: string) => void;
  removeFillValue: (id: string) => void;
}) {
  const editorStoreApi = useEditorStoreApi();
  const goToField = useGoToField();
  const t = useT();
  const filled = useFillStore((s) => isFieldFilled(field, s.values[field.id]));

  return (
    <li>
      <div
        className={cn(
          "group/row flex items-center gap-2 rounded-md px-2 py-1.5 text-body transition-colors",
          selected
            ? "bg-accent-soft ring-1 ring-inset ring-accent-line"
            : "hover:bg-elevated/70",
        )}
      >

        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            filled
              ? "bg-success"
              : mode === "fill" && field.required
                ? "bg-destructive"
                : "bg-border",
          )}
        />
        <button
          type="button"
          className="min-w-0 flex-1 truncate text-left"
          onClick={(e) => {

            if ((e.ctrlKey || e.metaKey) && mode === "design") {
              editorStoreApi.getState().toggleFieldSelection(field.id);
              return;
            }
            goToField(field.id, page);
          }}
        >
          <span className="block truncate">{field.label || field.id}</span>
          <span className="block text-micro text-muted-foreground">

            {mode === "fill"
              ? filled
                ? t("sidebar.filled")
                : field.required
                  ? t("sidebar.blankRequired")
                  : t("sidebar.blank")
              : t(FIELD_TYPE_KEYS[field.type])}
          </span>
        </button>

        {mode !== "fill" && (
          <>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-7"
            aria-label={t("sidebar.duplicateField")}
            onClick={(e) => {
              e.stopPropagation();
              duplicateField(field.id);
              const nextSelected = editorStoreApi.getState().selectedFieldId;
              if (nextSelected) requestFocus(nextSelected);
            }}
          >
            <Copy className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-7"
            aria-label={t("sidebar.deleteField")}
            onClick={(e) => {
              e.stopPropagation();
              deleteField(field.id);
              removeFillValue(field.id);
            }}
          >
            <Trash2 className="size-3.5" />
          </Button>
          </>
        )}
      </div>
    </li>
  );
});
