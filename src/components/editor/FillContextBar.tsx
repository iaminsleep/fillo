import { ChevronDown, ChevronUp } from "lucide-react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { useEffect } from "react";
import { FieldValueControl } from "@/components/editor/FieldValueControl";
import { VoiceDictationBar } from "@/components/editor/VoiceDictationBar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRootNode } from "@/sdk/instance";
import { useEditorLayout } from "@/hooks/useEditorLayout";
import { revealField } from "@/lib/revealField";
import { useFieldNavigation } from "@/lib/useFieldNavigation";
import { useT } from "@/i18n";

export function FillContextBar() {
  const t = useT();
  const root = useRootNode();
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const setFillValue = useFillStore((s) => s.setValue);
  const value = useFillStore((s) => (selectedFieldId ? (s.values[selectedFieldId] ?? "") : ""));
  const { selectedField, selectedIdx, totalFields, goToNeighbor } = useFieldNavigation();

  const { short } = useEditorLayout();

  useEffect(() => {
    if (selectedFieldId) revealField(root, selectedFieldId);
  }, [selectedFieldId, root]);

  return (
    <div
      data-covers-canvas
      className="z-30 shrink-0 border-t border-line bg-surface px-2 py-1.5"
    >
      {selectedField ? (

        <div className={cn(short ? "flex items-center gap-2" : "flex flex-col gap-1.5")}>
          <div className="flex min-w-0 items-center gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className={cn("shrink-0", short ? "size-9" : "size-11")}
              aria-label={t("fill.previousField")}
              onClick={() => goToNeighbor(true)}
            >
              <ChevronUp className="size-4" />
            </Button>
            {!short && (
              <div className="min-w-0 flex-1 text-center">
                <div className="truncate text-small font-medium text-foreground">
                  {selectedField.label || selectedField.id}
                </div>
                <div className="text-micro tabular-nums text-muted-foreground">
                  {t("fill.fieldOfTotal", {
                    n: selectedIdx >= 0 ? selectedIdx + 1 : 0,
                    total: totalFields,
                  })}
                </div>
              </div>
            )}
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className={cn("shrink-0", short ? "size-9" : "size-11")}
              aria-label={t("fill.nextField")}
              onClick={() => goToNeighbor(false)}
            >
              <ChevronDown className="size-4" />
            </Button>
            <div className={cn("min-w-0", short ? "max-w-32" : "max-w-[42%] shrink-0")}>
              <VoiceDictationBar compact />
            </div>
          </div>
          <div className={cn(short && "min-w-0 flex-1")}>
            <FieldValueControl
              field={selectedField}
              value={value}
              rows={short ? 1 : 2}
              hideLabel
              onChange={(v) => setFillValue(selectedField.id, v)}
            />
          </div>

        </div>
      ) : (
        <p className="py-2 text-center text-small text-muted-foreground">
          {totalFields === 0
            ? t("fill.noFieldsYet")
            : t("fill.tapAField")}
        </p>
      )}
    </div>
  );
}
