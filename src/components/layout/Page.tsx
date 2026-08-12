import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Page({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col px-4 sm:px-8">
      <header className="border-b border-line">

        <div className="flex w-full flex-wrap items-end justify-between gap-x-5 gap-y-3 pb-5 pt-7 sm:pt-9">
          <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <h1 className="break-words text-display font-semibold">{title}</h1>
            {description && (
              <p className="mt-2 text-body text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </header>
      <div className="w-full min-w-0 flex-1 py-6 sm:py-8">{children}</div>
    </div>
  );
}

export const SECTION_LABEL =
  "text-body font-semibold text-muted-foreground";

export function SectionHead({
  title,
  count,
  action,
  className,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  className?: string;
}) {
  return (

    <div className={cn("mb-2 flex min-h-8 items-center justify-between gap-3", className)}>
      <h2 className={SECTION_LABEL}>
        {title}
        {count !== undefined && <span className="ml-1.5 tabular-nums normal-case">{count}</span>}
      </h2>
      {action}
    </div>
  );
}
