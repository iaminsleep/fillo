import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { useFillStore } from "@/stores/StoreProvider";

export function SubjectSwitchDialog() {
  const t = useT();
  const pending = useFillStore((s) => s.pendingSwitch);
  const answerSwitch = useFillStore((s) => s.answerSwitch);

  if (!pending) return null;

  return (

    <Dialog open onOpenChange={(next) => !next && answerSwitch(false)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {pending.label
              ? t("context.switchTitle", { record: pending.label })
              : t("context.switchTitleOther")}
          </DialogTitle>
          <DialogDescription>{t("context.switchBody")}</DialogDescription>
        </DialogHeader>

        <ul className="space-y-1">
          {pending.plan.edited.map((field) => (
            <li key={field.id} className="rounded-md bg-elevated/50 px-2 py-1.5">
              <p className="truncate text-micro text-muted-foreground">{field.label}</p>
              <p className="truncate text-body">{field.value}</p>
            </li>
          ))}
        </ul>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => answerSwitch(true)}>
            {t("context.switchReplace")}
          </Button>

          <Button type="button" autoFocus onClick={() => answerSwitch(false)}>
            {t("context.switchKeep")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
