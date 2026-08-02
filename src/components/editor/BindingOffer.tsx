import { Link2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useT } from "@/i18n";
import { proposeBindings } from "@/lib/bindingOffer";
import { canDesign } from "@/sdk/access";
import { useAccess } from "@/sdk/instance";
import { useContextSchema } from "@/sdk/useHostContext";
import { useEditorStore } from "@/stores/StoreProvider";

export function BindingOffer() {
  const t = useT();
  const access = useAccess();
  const pages = useEditorStore((s) => s.pages);
  const updateFields = useEditorStore((s) => s.updateFields);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const saveDraft = useEditorStore((s) => s.saveDraft);
  const { schema } = useContextSchema();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const fields = pages.flatMap((page) => page.fields);
  const proposals = schema ? proposeBindings(fields, schema.keys) : [];

  if (dismissed || proposals.length === 0 || !canDesign(access)) return null;

  const bindAll = () => {

    pushHistory();
    updateFields(
      Object.fromEntries(
        proposals.map((proposal) => [
          proposal.fieldId,
          { source: { kind: "context" as const, entity: proposal.entity, key: proposal.key } },
        ]),
      ),
    );
    void saveDraft();
    setOpen(false);
    toast.success(t("context.bound", { count: proposals.length }));
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="shrink-0">
          <Link2 className="size-3.5" />
          {t("context.offerAll", { count: proposals.length })}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-80">
        <DropdownMenuLabel>{t("context.offerPreview")}</DropdownMenuLabel>
        <ul className="max-h-60 space-y-0.5 overflow-auto px-2 py-1">
          {proposals.map((proposal) => (
            <li key={proposal.fieldId} className="truncate text-body">
              {proposal.fieldLabel}
              <span className="text-muted-foreground"> → {proposal.keyLabel}</span>
            </li>
          ))}
        </ul>
        <DropdownMenuSeparator />
        <div className="flex gap-2 p-2">
          <Button type="button" size="sm" className="flex-1" onClick={bindAll}>
            {t("context.bindAll")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {

              setDismissed(true);
              setOpen(false);
            }}
          >
            {t("context.offerDismiss")}
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
