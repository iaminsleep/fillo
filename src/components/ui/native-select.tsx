import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type NativeSelectProps = ComponentProps<"select"> & { containerClassName?: string };

export function NativeSelect({ className, containerClassName, ...props }: NativeSelectProps) {
  return (
    <div className={cn("relative min-w-0 max-w-full", containerClassName)}>
      <select
        className={cn(
          "block min-h-10 w-full appearance-none rounded-md border border-border bg-background ps-3 pe-10 text-ui text-foreground forced-colors:appearance-auto forced-colors:pe-3",
          className,
        )}
        {...props}
      />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground forced-colors:hidden" />
    </div>
  );
}
