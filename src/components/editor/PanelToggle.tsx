import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export function PanelToggle({
  side,
  open,
  onToggle,
  className,
}: {
  side: "left" | "right";
  open: boolean;
  onToggle: () => void;
  className?: string;
}) {
  const t = useT();
  const left = side === "left";
  const Icon = left ? (open ? PanelLeftClose : PanelLeftOpen) : open ? PanelRightClose : PanelRightOpen;
  const label = left
    ? open
      ? t("panels.hidePages")
      : t("panels.showPages")
    : open
      ? t("panels.hideProperties")
      : t("panels.showProperties");

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={open}
          onClick={onToggle}
          className={cn("size-7 text-muted-foreground hover:text-foreground", className)}
        >
          <Icon className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {label} · {left ? "[" : "]"}
      </TooltipContent>
    </Tooltip>
  );
}
