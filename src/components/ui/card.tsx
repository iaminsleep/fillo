import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  interactive,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface",
        interactive &&
          "cursor-pointer transition-colors duration-100 hover:border-muted-foreground/40 hover:bg-elevated/35",
        className,
      )}
      {...props}
    />
  );
}
