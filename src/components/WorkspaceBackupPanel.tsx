import { useReportError } from "@/sdk/reportError";
import { Download, HardDrive, TriangleAlert, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SettingHeading } from "@/components/settings/SettingHeading";
import { backupStatus, loadLastBackup, markBackupTaken, type BackupStatus } from "@/lib/backupAge";
import { cn } from "@/lib/utils";
import { userFacingStorageMessage, useStorage } from "@/storage";
import { useT } from "@/i18n";
import { canDesign } from "@/sdk/access";
import { useAccess } from "@/sdk/instance";

export function WorkspaceBackupPanel({ onImported }: { onImported?: () => void }) {
  const t = useT();

  const canWrite = canDesign(useAccess());
  const storage = useStorage();
  const reportError = useReportError();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<BackupStatus | null>(null);

  const refreshStatus = async () => setStatus(backupStatus(await loadLastBackup(storage)));

  useEffect(() => {
    void refreshStatus();
  }, []);

  const exportZip = async () => {
    setBusy(true);
    try {
      const blob = await storage.exportWorkspace();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fillo-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);

      await markBackupTaken(storage);
      await refreshStatus();
      toast.success(t("backupPanel.downloaded"));
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    } finally {
      setBusy(false);
    }
  };

  const importZip = async (file: File) => {
    setBusy(true);
    try {
      const result = await storage.importWorkspace(file, "skip");
      toast.success(t("backupPanel.restored", { imported: result.imported, skipped: result.skipped }));
      onImported?.();
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-5 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <SettingHeading icon={HardDrive}>{t("backupPanel.title")}</SettingHeading>

        {status && (
          <p
            className={cn(
              "mt-2 flex items-center gap-1.5 text-small",
              status.kind === "fresh" ? "text-muted-foreground" : "text-destructive",
            )}
          >
            {status.kind !== "fresh" && (
              <TriangleAlert className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
            )}
            {t(status.messageKey, { days: t("backup.days", { count: status.days }) })}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 lg:shrink-0">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void exportZip()}
        >
          <Download className="size-3.5" />
          {t("backupPanel.download")}
        </Button>
        {canWrite && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="size-3.5" />
            {t("backupPanel.restore")}
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void importZip(f);
          }}
        />
      </div>
    </div>
  );
}
