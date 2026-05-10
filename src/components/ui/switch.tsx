import * as SwitchPrimitives from "@radix-ui/react-switch";
import * as React from "react";
import { cn } from "@/lib/utils";

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(

      "peer relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center overflow-hidden rounded-full bg-elevated transition-colors data-[state=checked]:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50",
      "before:pointer-events-none before:absolute before:inset-0 before:rounded-full before:border before:border-control-line before:transition-colors data-[state=checked]:before:border-accent-line",
      className,
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className="pointer-events-none relative block size-5 rounded-full bg-switch-thumb shadow-(--switch-thumb-shadow) transition-[transform,background-color] data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary data-[state=checked]:shadow-none"
    />
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
