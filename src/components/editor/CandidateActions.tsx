import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

const btnClass =
  "m-0 grid h-8 grid-flow-col place-items-center gap-1 rounded-sm border-0 bg-surface py-0 text-ui font-medium ring-1 ring-border hover:bg-elevated [&_svg]:block [&_svg]:size-3.5";

export function CandidateActions({
  onAccept,
  onDismiss,
  className,
  layout = "list",
}: {
  onAccept: () => void;
  onDismiss: () => void;
  className?: string;
  layout?: "overlay" | "list";
}) {
  const t = useT();
  const padding = layout === "overlay" ? "px-1.5" : "px-3";
  return (
    <div
      className={cn(
        "relative z-20 flex flex-wrap items-center justify-center gap-1",
        className,
      )}
    >
      <button
        type="button"
        aria-label={t("candidates.accept")}
        className={cn(btnClass, padding, "text-accent-ink")}
        onClick={(e) => {
          e.stopPropagation();
          onAccept();
        }}
      >
        <Check strokeWidth={2.5} aria-hidden />
        {t("candidates.accept")}
      </button>
      <button
        type="button"
        aria-label={t("candidates.dismiss")}
        className={cn(btnClass, padding, "text-muted-foreground hover:text-foreground")}
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
      >
        <X strokeWidth={2.5} aria-hidden />
        {t("candidates.dismiss")}
      </button>
    </div>
  );
}
