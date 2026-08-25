import { Trash2, TriangleAlert } from "lucide-react";
import { SettingHeading } from "@/components/settings/SettingHeading";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n";
import { useReportError } from "@/sdk/reportError";
import { userFacingStorageMessage, useStorage, useWorkspace } from "@/storage";

export function DeleteEverything() {
  const t = useT();
  const storage = useStorage();
  const workspace = useWorkspace();
  const reportError = useReportError();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [holds, setHolds] = useState<{ templates: number; documents: number } | null>(null);
  const word = t("settings.deleteAll.confirmWord");

  const confirmed = typed.trim().toLocaleUpperCase() === word.toLocaleUpperCase();

  const start = async () => {
    setTyped("");
    setHolds(null);
    setOpen(true);
    try {
      const [templates, documents] = await Promise.all([
        storage.listTemplates(),
        storage.listGeneratedDocuments(),
      ]);
      setHolds({ templates: templates.length, documents: documents.length });
    } catch {

    }
  };

  const remove = async () => {
    setBusy(true);
    try {

      await workspace.deleteEverything();
      setOpen(false);
      toast.success(t("settings.deleteAll.done"));

      navigate("/dashboard");
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-1.5">
      <SettingHeading icon={Trash2}>{t("settings.deleteAll.title")}</SettingHeading>
      <p className="max-w-prose text-small leading-relaxed text-muted-foreground">
        {t("settings.deleteAll.body")}
      </p>
      <Button type="button" variant="outline" className="mt-1" onClick={() => void start()}>
        <Trash2 className="size-3.5" />
        {t("settings.deleteAll.action")}
      </Button>

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("settings.deleteAll.title")}</DialogTitle>
            <DialogDescription>{t("settings.deleteAll.body")}</DialogDescription>
          </DialogHeader>

          {holds && (
            <p className="text-small text-foreground">
              {t("settings.deleteAll.holds", {
                templates: holds.templates,
                documents: holds.documents,
              })}
            </p>
          )}

          <p className="flex items-start gap-1.5 text-small text-muted-foreground">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} aria-hidden />
            {t("settings.deleteAll.irreversible")}
          </p>

          <label className="block space-y-1.5">
            <span className="text-small text-muted-foreground">
              {t("settings.deleteAll.confirmLabel", { word })}
            </span>
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!confirmed || busy}
              onClick={() => void remove()}
            >
              {t("settings.deleteAll.action")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
