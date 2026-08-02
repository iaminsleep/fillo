import { History } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale, useT } from "@/i18n";
import { formatRelative } from "@/lib/format";
import { findCarryOffer, type CarryOffer as Offer } from "@/lib/lastFilled";
import { useStorage } from "@/storage";
import { useEditorStore, useFillStore, useFillStoreApi } from "@/stores/StoreProvider";

export function CarryOffer() {
  const t = useT();
  const locale = useLocale();
  const templateId = useEditorStore((s) => s.templateId);
  const pages = useEditorStore((s) => s.pages);
  const pushHistory = useFillStore((s) => s.pushHistory);
  const setValue = useFillStore((s) => s.setValue);
  const fillStoreApi = useFillStoreApi();
  const storage = useStorage();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!templateId) return;
    let cancelled = false;
    const fields = pages.flatMap((p) => p.fields);

    void findCarryOffer(storage, templateId, fields, fillStoreApi.getState().values)
      .then((found) => !cancelled && setOffer(found))
      .catch(() => !cancelled && setOffer(null));
    return () => {
      cancelled = true;
    };
  }, [templateId, pages, attempt, fillStoreApi, storage]);

  const left = useFillStore((s) =>
    offer ? offer.pairs.filter((p) => !(s.values[p.targetId] ?? "").trim()).length : 0,
  );

  if (!offer || left === 0) return null;

  const pairs = offer.pairs;
  const apply = () => {

    pushHistory();
    const values = fillStoreApi.getState().values;
    let filled = 0;
    for (const pair of pairs) {
      if ((values[pair.targetId] ?? "").trim()) continue;
      setValue(pair.targetId, pair.value, { skipHistory: true });
      filled += 1;
    }
    setOpen(false);
    setAttempt((n) => n + 1);
    toast.success(t("carryForward.done", { count: filled }));
  };

  const when = formatRelative(offer.at, locale);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="shrink-0">
          <History className="size-3.5" />
          {offer.fromDocument
            ? t("carryForward.fromOther", { document: offer.fromDocument, when })
            : t("carryForward.label", { when })}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-80">
        <DropdownMenuLabel className="text-muted-foreground">
          {t("carryForward.preview")}
        </DropdownMenuLabel>
        {pairs.map((pair) => (
          <div key={pair.targetId} className="px-2 py-1">
            <div className="truncate text-micro text-muted-foreground">{pair.label}</div>
            <div className="truncate text-body">{pair.value}</div>
          </div>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={apply}>{t("carryForward.apply")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
