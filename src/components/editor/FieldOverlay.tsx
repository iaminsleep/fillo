import { Copy, Trash2 } from "lucide-react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { candidateVisible } from "@/stores/editorStore";
import { snapValue } from "@/stores/editorStore";
import { useCallback, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CandidateActions } from "@/components/editor/CandidateActions";
import { OverlayActionBar, overlayBarPosition } from "@/components/editor/OverlayActionBar";
import {
  placeholderFits,
  repeatsPrintedLabel,
  textBeside,
  type TextBox,
} from "@/lib/pageText";
import { confidenceLabelKey } from "@/lib/confidence";
import { applyResize, type ResizeHandle } from "@/lib/fieldResize";
import { moveFields } from "@/lib/moveFields";
import { boundsOf, centreGuides, NO_GUIDES, type Guides } from "@/lib/centreGuides";
import { CONTEXT_DRAG_TYPE, readContextDrag } from "@/sdk/contextDrag";
import { FillFieldInput } from "@/components/editor/FillFieldInput";
import { FieldValuePreview } from "@/components/editor/FieldValuePreview";
import { OptionListEditor } from "@/components/editor/OptionListEditor";
import { checkboxMark, selectOptions } from "@/lib/fieldFormat";
import { useT } from "@/i18n";
import { FieldTypeItems } from "./FieldTypeItems";
import { useFieldNaming } from "@/lib/fieldNaming";
import { fieldFontSizePx, fieldPreviewStyle, FIELD_PLACEHOLDER_CLASS } from "@/lib/fillPreview";
import { fontSizeFromHeight, slugFieldId } from "@/lib/fieldMetrics";
import type { FieldType, TemplateField } from "@/types";
import { HIGH_CONFIDENCE, defaultStyle } from "@/types";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { fieldsInReadingOrder } from "@/lib/fieldOrder";
import { fieldDisplayName } from "@/lib/fieldNaming";
import { cn } from "@/lib/utils";

interface FieldOverlayProps {
  fields: TemplateField[];
  scale: number;
  pageWidth: number;
  pageHeight: number;
  selectedFieldId: string | null;
  tool: "select" | "draw";
  onSelect: (id: string | null) => void;

  printedText?: TextBox[];
}

type DragMode = "move" | "draw" | ResizeHandle | null;

interface DraftRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PendingField extends DraftRect {
  page: number;
}

const HANDLES: ResizeHandle[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

function hasCheckboxMark(field: TemplateField): boolean {
  return field.type === "checkbox" && checkboxMark(field, false).length > 0;
}

function isResize(mode: DragMode): mode is ResizeHandle {
  return mode !== null && mode !== "move" && mode !== "draw";
}

function handleClass(handle: ResizeHandle): string {
  const size = "size-2";
  const pos: Record<ResizeHandle, string> = {
    n: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
    s: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
    e: "right-0 top-1/2 -translate-y-1/2 translate-x-1/2 cursor-ew-resize",
    w: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
    ne: "right-0 top-0 -translate-y-1/2 translate-x-1/2 cursor-nesw-resize",
    nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
    se: "bottom-0 right-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
    sw: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  };
  return cn(
    "absolute z-10 rounded-[1px] bg-field-border-hover",
    size,
    pos[handle],

    "before:absolute before:-inset-3 before:content-[''] pointer-coarse:size-3 pointer-coarse:before:-inset-4",
  );
}

function visibleHandles(touch: boolean): ResizeHandle[] {
  return touch ? ["nw", "ne", "se", "sw"] : HANDLES;
}

export function FieldOverlay({
  fields,
  scale,
  pageWidth,
  pageHeight,
  selectedFieldId,
  tool,
  onSelect,
  printedText = [],
}: FieldOverlayProps) {
  const addField = useEditorStore((s) => s.addField);
  const updateField = useEditorStore((s) => s.updateField);
  const updateFields = useEditorStore((s) => s.updateFields);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const toggleFieldSelection = useEditorStore((s) => s.toggleFieldSelection);
  const deleteField = useEditorStore((s) => s.deleteField);
  const duplicateField = useEditorStore((s) => s.duplicateField);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const currentPage = useEditorStore((s) => s.currentPage);
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const mode = useEditorStore((s) => s.mode);
  const pages = useEditorStore((s) => s.pages);
  const candidates = useEditorStore((s) => s.candidates);
  const candidateFilter = useEditorStore((s) => s.candidateFilter);
  const acceptCandidate = useEditorStore((s) => s.acceptCandidate);
  const dismissCandidate = useEditorStore((s) => s.dismissCandidate);
  const fillValues = useFillStore((s) => s.values);
  const setFillValue = useFillStore((s) => s.setValue);
  const removeFillValue = useFillStore((s) => s.removeValue);
  const coarse = useMediaQuery("(pointer: coarse)");
  const focusRequestId = useFillStore((s) => s.focusRequestId);
  const clearFocusRequest = useFillStore((s) => s.clearFocusRequest);
  const caretRequest = useFillStore((s) => s.caretRequest);
  const clearCaretRequest = useFillStore((s) => s.clearCaretRequest);
  const requestFocus = useFillStore((s) => s.requestFocus);

  const [hoveredCandidate, setHoveredCandidate] = useState<string | null>(null);
  const [hoveredField, setHoveredField] = useState<string | null>(null);

  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftRect | null>(null);
  const [guides, setGuides] = useState<Guides>(NO_GUIDES);
  const [pending, setPending] = useState<PendingField | null>(null);
  const [pendingName, setPendingName] = useState("");
  const [pendingType, setPendingType] = useState<FieldType>("text");

  const t = useT();
  const naming = useFieldNaming();
  const [pendingOptions, setPendingOptions] = useState<string[]>(() => [
    t("fieldDefaults.optionYes"),
    t("fieldDefaults.optionNo"),
  ]);

  const dragRef = useRef<{
    mode: DragMode;
    fieldId?: string;
    startX: number;
    startY: number;
    orig?: TemplateField;

    group?: TemplateField[];

    moved?: boolean;
  } | null>(null);

  const toPts = useCallback(
    (clientX: number, clientY: number, el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / scale,
        y: (clientY - rect.top) / scale,
      };
    },
    [scale],
  );

  const finishDraw = (rect: DraftRect) => {
    if (rect.w < 8 || rect.h < 8) return;
    const defaultName = t("fieldDefaults.name");
    setPending({
      x: snapValue(rect.x, snapEnabled),
      y: snapValue(rect.y, snapEnabled),
      w: Math.max(snapValue(rect.w, snapEnabled), 8),
      h: Math.max(snapValue(rect.h, snapEnabled), 8),
      page: currentPage,
    });
    setPendingName(defaultName);
    setPendingType("text");
  };

  const confirmPending = () => {
    if (!pending) return;
    const label = pendingName.trim() || t("fieldDefaults.name");
    const id = slugFieldId(label);
    const options =
      pendingType === "select" ? selectOptions({ options: pendingOptions }) : null;
    addField(pending.page, {
      id,
      type: pendingType,
      label,
      x: pending.x,
      y: pending.y,
      width: pending.w,
      height: pending.h,
      required: false,
      multiline: pendingType === "multiline",
      options,
      style: {
        ...defaultStyle(),
        font_size: fontSizeFromHeight(pending.h),
      },
    });
    setPending(null);
  };

  const onPointerDownBg = (e: PointerEvent<HTMLDivElement>) => {
    if (pending) return;
    if (mode === "fill" || tool !== "draw") {
      onSelect(null);
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = toPts(e.clientX, e.clientY, e.currentTarget);
    dragRef.current = { mode: "draw", startX: x, startY: y };
    setDraft({ x, y, w: 0, h: 0 });
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { x, y } = toPts(e.clientX, e.clientY, e.currentTarget);

    if (drag.mode === "draw") {
      setDraft({
        x: Math.min(drag.startX, x),
        y: Math.min(drag.startY, y),
        w: Math.abs(x - drag.startX),
        h: Math.abs(y - drag.startY),
      });
      return;
    }

    if (!drag.orig || !drag.fieldId) return;
    if (drag.mode === "move") {
      if (x !== drag.startX || y !== drag.startY) drag.moved = true;
      const group = drag.group ?? [drag.orig];
      const moved = moveFields(
        group,
        drag.fieldId,
        x - drag.startX,
        y - drag.startY,
        pageWidth,
        pageHeight,
        snapEnabled,
      );

      const placed = group.map((f) => ({ ...moved[f.id], width: f.width, height: f.height }));
      const next = snapEnabled
        ? centreGuides(boundsOf(placed)!, pageWidth, pageHeight, 6 / scale)
        : NO_GUIDES;
      if (next.dx || next.dy) {
        for (const id of Object.keys(moved)) {
          moved[id] = { x: moved[id].x + next.dx, y: moved[id].y + next.dy };
        }
      }
      setGuides((held) =>
        held.vertical === next.vertical && held.horizontal === next.horizontal ? held : next,
      );
      updateFields(moved);
    } else if (isResize(drag.mode)) {
      updateField(
        drag.fieldId,
        applyResize(
          drag.orig,
          drag.mode,
          x - drag.startX,
          y - drag.startY,
          pageWidth,
          pageHeight,
          snapEnabled,
          e.shiftKey,
        ),
      );
    }
  };

  const endPointer = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === "draw") {
      const { x, y } = toPts(e.clientX, e.clientY, e.currentTarget);
      const rect = {
        x: Math.min(drag.startX, x),
        y: Math.min(drag.startY, y),
        w: Math.abs(x - drag.startX),
        h: Math.abs(y - drag.startY),
      };
      if (rect.w < 8 || rect.h < 8) {
        rect.x = Math.min(drag.startX, pageWidth - 160);
        rect.y = Math.min(drag.startY, pageHeight - 24);
        rect.w = 160;
        rect.h = 22;
      }
      finishDraw(rect);
    }

    if (drag.mode === "move" && !drag.moved && drag.fieldId && (drag.group?.length ?? 0) > 1) {
      onSelect(drag.fieldId);
    }

    dragRef.current = null;
    setDraft(null);
    setGuides(NO_GUIDES);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {

    }
  };

  const startFieldDrag = (
    e: PointerEvent,
    field: TemplateField,
    modeHandle: "move" | ResizeHandle,
  ) => {
    if (pending || mode === "fill") return;
    e.stopPropagation();
    e.preventDefault();

    if (e.ctrlKey || e.metaKey) {
      toggleFieldSelection(field.id);
      return;
    }

    const moving = selectedIds.includes(field.id) ? selectedIds : [field.id];
    if (moving.length === 1) onSelect(field.id);

    pushHistory();
    const layer = (e.currentTarget as HTMLElement).closest("[data-field-overlay]") as HTMLElement | null;
    if (!layer) return;
    layer.setPointerCapture(e.pointerId);
    const { x, y } = toPts(e.clientX, e.clientY, layer);
    dragRef.current = {
      mode: modeHandle,
      fieldId: field.id,
      startX: x,
      startY: y,
      orig: { ...field, style: { ...field.style } },
      group: fields.filter((f) => moving.includes(f.id)),
    };
  };

  const pageCandidates =
    mode === "fill"
      ? []
      : candidates.filter((c) => c.page === currentPage && candidateVisible(c, candidateFilter));

  const goToNeighbor = async (fieldId: string, backward: boolean) => {

    const orderedFields = fieldsInReadingOrder(pages);
    const idx = orderedFields.findIndex((f) => f.id === fieldId);
    if (idx < 0 || orderedFields.length === 0) return;
    const next = orderedFields[(idx + (backward ? -1 : 1) + orderedFields.length) % orderedFields.length];

    if (next.page !== currentPage) setCurrentPage(next.page);
    onSelect(next.id);
    requestFocus(next.id);
  };

  return (
    <>
      <div
        data-field-overlay
        className={cn(
          "absolute inset-0 isolate",
          mode === "fill" ? "cursor-text" : tool === "draw" ? "cursor-crosshair" : "cursor-default",
        )}
        style={{ width: pageWidth * scale, height: pageHeight * scale }}
        onPointerDown={onPointerDownBg}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onPointerLeave={() => {
          setHoveredCandidate(null);
          setHoveredField(null);
        }}
      >
        {pageCandidates.map((cand) => (
          <div
            key={cand.id}
            className={cn(
              "absolute z-[3] overflow-visible border border-dashed",
              cand.confidence >= HIGH_CONFIDENCE ? "border-success/80" : "border-destructive/80",

              hoveredCandidate === cand.id &&
                (cand.confidence >= HIGH_CONFIDENCE
                  ? "border-solid border-success-border-hover"
                  : "border-solid border-destructive-border-hover"),
            )}
            style={{
              left: cand.x * scale,
              top: cand.y * scale,
              width: cand.width * scale,
              height: cand.height * scale,
            }}
            title={`${fieldDisplayName(cand.label, cand.suggested_id, naming)} · ${t(confidenceLabelKey(cand.confidence))}`}
            data-candidate-id={cand.id}
            onPointerEnter={() => setHoveredCandidate(cand.id)}
            onPointerDown={(e) => {

              e.stopPropagation();
              e.preventDefault();
            }}
          >
            <div
              className={cn(
                "pointer-events-none absolute inset-0",
                cand.confidence >= HIGH_CONFIDENCE ? "bg-success/15" : "bg-destructive/15",
              )}
            />
          </div>
        ))}
        {(() => {
          const cand = pageCandidates.find((c) => c.id === hoveredCandidate);
          if (!cand) return null;

          const place = overlayBarPosition({
            top: cand.y * scale,
            height: cand.height * scale,
            left: cand.x * scale,
            width: cand.width * scale,
            pageWidth: pageWidth * scale,
            scale,
          });

          return (
            <OverlayActionBar
              {...place}
              testId="candidate-actions"
              ownerAttr={{ "data-candidate-actions-for": cand.id }}
              label={`${fieldDisplayName(cand.label, cand.suggested_id, naming)} · ${t(confidenceLabelKey(cand.confidence))}`}
            >
              <CandidateActions
                layout="overlay"
                onAccept={() => acceptCandidate(cand.id, naming)}
                onDismiss={() => dismissCandidate(cand.id)}
              />
            </OverlayActionBar>
          );
        })()}
        {fields.map((field) => {
          const selected = selectedIds.includes(field.id);
          const fillValue = fillValues[field.id] ?? "";

          const preview = fieldPreviewStyle(field);
          if (mode === "fill") {
            return (
              <div
                key={field.id}
                data-fill-field-id={field.id}
                className={cn(

                  "absolute z-[1] overflow-hidden ring-1 ring-inset",
                  "hover:ring-field-border-hover",
                  selected ? "ring-field-border-hover bg-field-selected/40" : "ring-field-line bg-field/40",
                  dropTarget === field.id && "ring-field-border-hover bg-field-selected",
                )}
                style={{
                  left: field.x * scale,
                  top: field.y * scale,
                  width: field.width * scale,
                  height: field.height * scale,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelect(field.id);
                }}

                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(CONTEXT_DRAG_TYPE)) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  if (dropTarget !== field.id) setDropTarget(field.id);
                }}
                onDragLeave={() => setDropTarget((id) => (id === field.id ? null : id))}
                onDrop={(e) => {
                  const dropped = readContextDrag(e.dataTransfer);
                  setDropTarget(null);
                  if (!dropped) return;
                  e.preventDefault();
                  onSelect(field.id);
                  setFillValue(field.id, dropped.value);
                }}
              >
                <FillFieldInput
                  field={field}
                  scale={scale}
                  value={fillValue}
                  selected={selected}
                  focusRequest={focusRequestId === field.id}
                  caretRequest={
                    caretRequest?.fieldId === field.id ? caretRequest.position : null
                  }
                  onSelect={() => onSelect(field.id)}
                  onChange={(v) => setFillValue(field.id, v)}
                  onTab={(backward) => goToNeighbor(field.id, backward)}
                  onFocusHandled={clearFocusRequest}
                  onCaretHandled={clearCaretRequest}
                />
              </div>
            );
          }
          return (
            <div
              key={field.id}
              data-fill-field-id={field.id}
              data-selected={selected || undefined}
              className={cn(

                "absolute z-[1] overflow-visible ring-1 ring-inset text-micro text-foreground select-none cursor-move",
                "hover:ring-field-border-hover",
                selected ? "ring-field-border-hover bg-field-selected" : "ring-field-line bg-field",
              )}
              style={{
                left: field.x * scale,
                top: field.y * scale,
                width: field.width * scale,
                height: field.height * scale,
              }}
              onPointerDown={(e) => startFieldDrag(e, field, "move")}
              onPointerEnter={() => setHoveredField(field.id)}
            >
              {fillValue || hasCheckboxMark(field) ? (

                <FieldValuePreview field={field} value={fillValue} scale={scale} preview={preview} />
              ) : (
                (() => {
                  const size = fieldFontSizePx(field, scale);
                  const name = field.label || field.id;

                  if (!placeholderFits(field.width * scale, size)) return null;
                  if (repeatsPrintedLabel(name, textBeside(field, printedText))) return null;
                  return (
                    <span
                      className="pointer-events-none flex h-full w-full items-center overflow-hidden px-1"
                      aria-hidden
                    >
                      <span
                        className={cn("block w-full truncate leading-none", FIELD_PLACEHOLDER_CLASS)}
                        style={{

                          fontFamily: preview.fontFamily,
                          fontSize: size,
                          textAlign: preview.textAlign,
                          fontWeight: preview.fontWeight,
                          fontStyle: preview.fontStyle,
                        }}
                      >
                        {name}
                      </span>
                    </span>
                  );
                })()
              )}

              {selected &&
                selectedIds.length === 1 &&
                visibleHandles(coarse).map((handle) => (
                  <span
                    key={handle}
                    className={handleClass(handle)}
                    onPointerDown={(e) => startFieldDrag(e, field, handle)}
                  />
                ))}
            </div>
          );
        })}
        {(() => {
          if (mode !== "design") return null;

          const field = fields.find((f) => f.id === (hoveredField ?? selectedFieldId));
          if (!field) return null;

          const place = overlayBarPosition({
            top: field.y * scale,
            height: field.height * scale,
            left: field.x * scale,
            width: field.width * scale,
            pageWidth: pageWidth * scale,
            scale,
          });

          return (
            <OverlayActionBar
              {...place}
              testId="field-actions"
              ownerAttr={{ "data-field-actions-for": field.id }}
              label={field.label || field.id}
            >
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-1.5 px-1.5"
                onClick={() => duplicateField(field.id)}
              >
                <Copy className="size-3.5" />
                {t("overlay.copy")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-1.5 px-1.5"
                onClick={() => {
                  deleteField(field.id);
                  removeFillValue(field.id);
                  setHoveredField(null);
                }}
              >
                <Trash2 className="size-3.5" />
                {t("common.delete")}
              </Button>
            </OverlayActionBar>
          );
        })()}
        {draft && (
          <div
            className="absolute border border-field-border-hover bg-field"
            style={{
              left: draft.x * scale,
              top: draft.y * scale,
              width: Math.max(draft.w * scale, 1),
              height: Math.max(draft.h * scale, 1),
            }}
          />
        )}

        {guides.vertical && (
          <div
            data-centre-guide="vertical"
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-[4] w-px bg-field-border-hover"
            style={{ left: (pageWidth * scale) / 2 }}
          />
        )}
        {guides.horizontal && (
          <div
            data-centre-guide="horizontal"
            aria-hidden
            className="pointer-events-none absolute inset-x-0 z-[4] h-px bg-field-border-hover"
            style={{ top: (pageHeight * scale) / 2 }}
          />
        )}
      </div>

      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("newField.title")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="field-name">{t("newField.label")}</Label>
              <Input
                id="field-name"
                autoFocus
                value={pendingName}
                onChange={(e) => setPendingName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmPending();
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("newField.type")}</Label>
              <Select value={pendingType} onValueChange={(v) => setPendingType(v as FieldType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <FieldTypeItems />
                </SelectContent>
              </Select>
            </div>
            {pendingType === "select" && (
              <div className="space-y-1.5">
                <Label>{t("newField.options")}</Label>
                <OptionListEditor options={pendingOptions} onChange={setPendingOptions} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPending(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={confirmPending}>
              {t("common.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
