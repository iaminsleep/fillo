import * as ProgressPrimitive from "@radix-ui/react-progress";
import * as React from "react";
import { cn } from "@/lib/utils";

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-elevated", className)}
    {...props}
  >

    {value == null ? (
      <div
        className="h-full w-1/3 rounded-full bg-accent-line"
        style={{ animation: "fillo-indeterminate 1.1s ease-in-out infinite" }}
      />
    ) : (
      <ProgressPrimitive.Indicator
        className="h-full bg-accent-line transition-transform duration-300"
        style={{ transform: `translateX(-${100 - value}%)` }}
      />
    )}
  </ProgressPrimitive.Root>
));
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
