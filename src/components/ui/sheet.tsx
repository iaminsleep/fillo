import * as SheetPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { usePortalContainer } from "@/sdk/portalContainer";
import { useT } from "@/i18n";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;

function SheetPortal(props: React.ComponentPropsWithoutRef<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal container={usePortalContainer() ?? undefined} {...props} />;
}

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    data-fillo-sheet="overlay"
    className={cn("fixed inset-0 z-50 bg-scrim", className)}
    {...props}
    ref={ref}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content> & {
    side?: "left" | "right" | "bottom";
  }
>(({ side = "left", className, children, ...props }, ref) => {
  const t = useT();
  return (
  <SheetPortal>
    <SheetOverlay />
    <SheetPrimitive.Content
      ref={ref}

      data-fillo-sheet={side}
      className={cn(
        "material fixed z-50 flex flex-col border-border p-0 shadow-dialog",
        side === "left" && "inset-y-0 left-0 h-full w-72 border-r",
        side === "right" && "inset-y-0 right-0 h-full w-80 border-l",

        side === "bottom" &&
          "inset-x-0 bottom-0 h-[72svh] w-full rounded-t-xl border-t pb-[env(safe-area-inset-bottom)]",
        className,
      )}
      {...props}
    >

      {side === "bottom" && (
        <div className="flex shrink-0 justify-center pb-1 pt-2.5" aria-hidden>
          <span className="h-1 w-9 rounded-full bg-border" />
        </div>
      )}
      {children}
      <SheetPrimitive.Close
        className="absolute right-3 top-3 grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground pointer-coarse:size-10"
        aria-label={t("common.close")}
      >
        <X className="size-4" />
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPortal>
  );
});
SheetContent.displayName = SheetPrimitive.Content.displayName;

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col gap-2 p-4 pr-12", className)} {...props} />
);
SheetHeader.displayName = "SheetHeader";

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title ref={ref} className={cn("text-title font-semibold", className)} {...props} />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

export { Sheet, SheetPortal, SheetOverlay, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetTitle };
