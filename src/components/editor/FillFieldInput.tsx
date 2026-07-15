import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hasAdjacentLine } from "@/lib/textareaCaret";
import { checkboxMark, formatFieldDate, parseFieldDate, selectOptions } from "@/lib/fieldFormat";
import {
  alignItemsClass,
  fieldFontSizePx,
  fieldLineHeightPx,
  fieldPadPx,
  fieldPreviewStyle,
  isMultilineField,
  FIELD_PLACEHOLDER_INPUT_CLASS,
} from "@/lib/fillPreview";
import { SignatureImage } from "@/components/editor/SignatureField";
import { cn } from "@/lib/utils";
import { useAccess } from "@/sdk/instance";
import { canFill } from "@/sdk/access";
import type { TemplateField } from "@/types";
import { useLocale } from "@/i18n";

export function FillFieldInput({
  field,
  scale,
  value,
  selected,
  focusRequest,
  caretRequest,
  onSelect,
  onChange,
  onTab,
  onFocusHandled,
  onCaretHandled,
}: {
  field: TemplateField;
  scale: number;
  value: string;
  selected: boolean;
  focusRequest: boolean;

  caretRequest?: number | null;
  onSelect: () => void;
  onChange: (value: string) => void;
  onTab: (backward: boolean) => void | Promise<void>;
  onFocusHandled: () => void;
  onCaretHandled?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement | null>(null);

  const [draft, setDraft] = useState<string | null>(null);

  const [snippetAt, setSnippetAt] = useState<number | null>(null);
  const locale = useLocale();
  const preview = fieldPreviewStyle(field);
  const fontSizePx = fieldFontSizePx(field, scale);

  const padPx = fieldPadPx(scale);

  const linePitchPx = fieldLineHeightPx(field, scale);

  const centerFieldInView = () => {
    const input = inputRef.current;
    if (!input) return;
    const fieldEl = input.closest("[data-fill-field-id]") as HTMLElement | null;
    const scrollEl = input.closest("[data-pdf-scroll-container]") as HTMLElement | null;
    if (!fieldEl || !scrollEl) return;

    const fieldRect = fieldEl.getBoundingClientRect();
    const scrollRect = scrollEl.getBoundingClientRect();

    const margin = 24;
    const visible =
      fieldRect.top >= scrollRect.top + margin &&
      fieldRect.bottom <= scrollRect.bottom - margin &&
      fieldRect.left >= scrollRect.left + margin &&
      fieldRect.right <= scrollRect.right - margin;
    if (visible) return;
    const nextLeft =
      scrollEl.scrollLeft + (fieldRect.left - scrollRect.left) - scrollRect.width / 2 + fieldRect.width / 2;
    const nextTop =
      scrollEl.scrollTop + (fieldRect.top - scrollRect.top) - scrollRect.height / 2 + fieldRect.height / 2;

    scrollEl.scrollTo({
      left: Math.max(0, nextLeft),
      top: Math.max(0, nextTop),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    if (!selected) return;
    const raf = requestAnimationFrame(centerFieldInView);
    return () => cancelAnimationFrame(raf);
  }, [scale, selected]);

  useEffect(() => {
    if (!focusRequest) return;

    if (window.matchMedia?.("(pointer: coarse)").matches) {

      centerFieldInView();
      onFocusHandled();
      return;
    }
    const el = inputRef.current;
    el?.focus();

    if (el && "setSelectionRange" in el && field.type !== "checkbox") {
      try {
        const end = (el as HTMLInputElement).value.length;
        (el as HTMLInputElement).setSelectionRange(end, end);
      } catch {

      }
    }
    centerFieldInView();
    onFocusHandled();
  }, [focusRequest, field.type, onFocusHandled]);

  useEffect(() => {
    if (caretRequest == null) return;
    const el = inputRef.current;
    if (el && "setSelectionRange" in el) {
      try {
        const pos = Math.min(caretRequest, (el as HTMLInputElement).value.length);

        if (selected) (el as HTMLInputElement).focus();

        (el as HTMLInputElement).setSelectionRange(pos, pos);
      } catch {

      }
    }
    onCaretHandled?.();
  }, [caretRequest, onCaretHandled, selected]);

  useEffect(() => {
    if (!selected) return;
    centerFieldInView();
  }, [selected]);

  const navigateField = (backward: boolean) => {
    void onTab(backward);
  };

  const isMultiline = isMultilineField(field);

  const onKeyDown = (e: KeyboardEvent) => {

    const takesText = field.type === "text" || isMultilineField(field);
    if (e.key === "/" && takesText && snippetAt === null) {
      const el = inputRef.current as HTMLInputElement | HTMLTextAreaElement | null;
      setSnippetAt(el?.selectionStart ?? value.length);

    }
    if (e.key === "Backspace" && snippetAt !== null) {
      const el = inputRef.current as HTMLInputElement | HTMLTextAreaElement | null;
      if ((el?.selectionStart ?? 0) <= snippetAt) setSnippetAt(null);
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const backward = e.key === "ArrowUp";

      const el = inputRef.current;
      if (isMultiline && el instanceof HTMLTextAreaElement && hasAdjacentLine(el, backward)) {

        return;
      }
      e.preventDefault();
      e.stopPropagation();
      navigateField(backward);
      return;
    }

    if (e.key === "Enter") {
      if (isMultiline) {

        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        e.stopPropagation();
        navigateField(e.shiftKey);
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      navigateField(e.shiftKey);
    }
  };

  const shownDate = formatFieldDate(value, field.date_format, locale);

  const draftIsCurrent = draft !== null && (parseFieldDate(draft) ?? draft) === value;

  const access = useAccess();

  const shared = {
    onPointerDown: (e: PointerEvent) => {
      e.stopPropagation();
      onSelect();
    },
    onKeyDown,

    readOnly: !canFill(access),

    style: {
      paddingLeft: padPx,
      paddingRight: padPx,
      fontFamily: preview.fontFamily,
      fontSize: fontSizePx,
      color: preview.color,
      textAlign: preview.textAlign,
      fontWeight: preview.fontWeight,
      fontStyle: preview.fontStyle,
      textDecorationLine: preview.textDecorationLine,
      colorScheme: "light",
    } as const,
  };

  if (field.type === "signature") {

    return (
      <button
        ref={(el) => {
          inputRef.current = el;
        }}
        type="button"
        aria-label={field.label || field.id}
        className={cn(
          "flex h-full w-full items-end bg-transparent p-0",
          alignItemsClass(field),
          selected && "ring-1 ring-field-border-hover",
        )}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {value ? (
          <SignatureImage id={value} className="max-h-full max-w-full object-contain object-bottom" />
        ) : null}
      </button>
    );
  }

  if (field.type === "checkbox") {
    const checked = value === "true";
    return (
      <button
        ref={(el) => {
          inputRef.current = el;
        }}
        type="button"
        aria-label={field.label || field.id}
        aria-pressed={checked}
        className={cn(
          "flex h-full w-full items-center bg-transparent leading-none",
          alignItemsClass(field),
          selected && "ring-1 ring-field-border-hover",
        )}
        {...shared}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();

          if (!canFill(access)) return;
          onChange(checked ? "" : "true");
        }}
      >
        <span className="select-none" style={{ fontFamily: preview.fontFamily, fontSize: fontSizePx * 1.1, color: preview.color }}>
          {checkboxMark(field, checked)}
        </span>
      </button>
    );
  }

  if (field.type === "date") {

    return (
      <input
        ref={(el) => {
          inputRef.current = el;
        }}
        aria-label={field.label || field.id}
        className={cn(
          "block h-full w-full overflow-hidden bg-transparent outline-none",
          FIELD_PLACEHOLDER_INPUT_CLASS,
          selected && "ring-1 ring-field-border-hover",
        )}
        placeholder={field.label || field.id}
        value={draftIsCurrent ? (draft as string) : shownDate}
        onFocus={() => setDraft(shownDate)}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);

          onChange(parseFieldDate(text) ?? text);
        }}
        {...shared}
      />
    );
  }

  if (field.type === "select") {
    return (
      <select
        ref={(el) => {
          inputRef.current = el;
        }}
        aria-label={field.label || field.id}
        className={cn(
          "block h-full w-full cursor-pointer appearance-none overflow-hidden bg-transparent outline-none",
          selected && "ring-1 ring-field-border-hover",
        )}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...shared}
      >
        <option value=""> </option>
        {selectOptions(field).map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  if (isMultiline) {
    return (
      <>
      <textarea
        ref={(el) => {
          inputRef.current = el;
        }}
        aria-label={field.label || field.id}
        className={cn(
          "block h-full w-full resize-none overflow-hidden bg-transparent py-0 outline-none",
          FIELD_PLACEHOLDER_INPUT_CLASS,
          selected && "ring-1 ring-field-border-hover",
        )}
        placeholder={field.label || field.id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...shared}

        style={{ ...shared.style, lineHeight: `${linePitchPx}px` }}
      />
      </>
    );
  }

  return (
    <>
    <input
      ref={(el) => {
        inputRef.current = el;
      }}
      type="text"
      aria-label={field.label || field.id}
      className={cn(
        "block h-full w-full overflow-hidden bg-transparent py-0 leading-none outline-none",
        FIELD_PLACEHOLDER_INPUT_CLASS,
        selected && "ring-1 ring-field-border-hover",
      )}
      placeholder={field.label || field.id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...shared}
    />
    </>
  );
}
