import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export function BackButton({
  fallback = "/",
  className,
}: {
  fallback?: string;
  className?: string;
}) {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();

  const canGoBack = location.key !== "default";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={cn("shrink-0 text-muted-foreground hover:text-foreground", className)}
      aria-label={t("common.back")}
      onClick={() => {
        if (canGoBack) navigate(-1);
        else navigate(fallback);
      }}
    >
      <ArrowLeft className="size-4" />
    </Button>
  );
}
