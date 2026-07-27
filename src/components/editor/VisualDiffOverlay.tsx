import type { FieldChangeType, FieldDiff } from "@/types";
import { cn } from "@/lib/utils";

type DiffSide = "base" | "compare";

const BORDER_BY_CHANGE: Record<FieldChangeType, string> = {
  added: "border-diff-added",
  removed: "border-diff-removed",
  moved: "border-diff-moved",
  resized: "border-diff-resized",
  style_changed: "border-diff-restyled",
};

const BG_BY_CHANGE: Record<FieldChangeType, string> = {
  added: "bg-diff-added/10",
  removed: "bg-diff-removed/10",
  moved: "bg-diff-moved/10",
  resized: "bg-diff-resized/10",
  style_changed: "bg-diff-restyled/10",
};

const CHANGE_ORDER: FieldChangeType[] = ["added", "removed", "moved", "resized", "style_changed"];

function pickPrimaryChange(changes: FieldChangeType[]) {
  for (const c of CHANGE_ORDER) if (changes.includes(c)) return c;
  return changes[0];
}

export function VisualDiffOverlay({
  diffs,
  side,
  scale,
  currentPage,
  visibleChanges,
  className,
}: {
  diffs: FieldDiff[];
  side: DiffSide;
  scale: number;
  currentPage: number;
  visibleChanges: Partial<Record<FieldChangeType, boolean>>;
  className?: string;
}) {
  return (
    <div className={cn("pointer-events-none absolute inset-0", className)}>
      {diffs.map((d) => {
        const rect = side === "base" ? d.old_rect : d.new_rect;
        if (!rect) return null;
        if (rect.page !== currentPage) return null;

        const allowed = d.changes.filter((c) => visibleChanges[c] ?? true);
        if (allowed.length === 0) return null;

        const primary = pickPrimaryChange(allowed);
        const left = rect.x * scale;
        const top = rect.y * scale;
        const width = rect.width * scale;
        const height = rect.height * scale;

        return (
          <div
            key={`${side}:${d.id}`}
            className={cn("absolute border-2", BORDER_BY_CHANGE[primary], BG_BY_CHANGE[primary])}
            style={{
              left,
              top,
              width,
              height,
            }}
          />
        );
      })}
    </div>
  );
}
