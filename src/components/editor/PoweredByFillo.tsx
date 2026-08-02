import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { useMetadata } from "@/sdk/metadata";

export function PoweredByFillo({ className, withArrow = false }: { className?: string; withArrow?: boolean }) {
  const t = useT();
  const { website } = useMetadata();

  return (
    <a
      href={website}
      target="_blank"
      rel="noreferrer noopener"
      className={cn(
        "inline-flex items-center gap-1 text-micro text-muted-foreground transition-colors hover:text-muted-foreground",
        className,
      )}
    >
      {t("branding.poweredBy")}
      {withArrow && <ArrowUpRight className="size-3" aria-hidden />}
    </a>
  );
}
