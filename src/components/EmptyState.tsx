import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative mx-auto max-w-md py-20 text-center", className)}>

      <div className="relative">
        <span className="material mx-auto grid size-14 place-items-center rounded-lg border border-border shadow-raised">
          <Icon className="size-6 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </span>
        <h2 className="mt-6 text-title font-medium text-foreground">{title}</h2>
        <p className="mx-auto mt-2 text-body leading-relaxed text-muted-foreground">
          {description}
        </p>
        {action && <div className="mt-7 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  const t = useT();
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3",
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" strokeWidth={2} aria-hidden />
      <div className="min-w-0 flex-1 text-body text-foreground">{message}</div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 text-body font-medium text-destructive underline-offset-4 hover:underline"
        >
          {t("nav.retry")}
        </button>
      )}
    </div>
  );
}
