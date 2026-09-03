import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import {
  exportLogSession, listLogSessions, logsAvailable, logsEnabled, setLogsEnabled, subscribeLogs,
} from "@/diagnostics/sessionLog";

export function LogsSetting() {
  const t = useT();
  const enabled = useSyncExternalStore(subscribeLogs, logsEnabled);
  const available = useSyncExternalStore(subscribeLogs, logsAvailable);
  const [sessions, setSessions] = useState<Awaited<ReturnType<typeof listLogSessions>>>([]);
  const [selected, select] = useState("");
  const [exporting, setExporting] = useState(false);
  const [failed, setFailed] = useState(false);
  const selectedId = sessions.some((session) => session.id === selected) ? selected : (sessions[0]?.id ?? "");

  useEffect(() => {
    let cancelled = false;
    void listLogSessions().then((items) => {
      if (!cancelled) setSessions(items);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [enabled]);

  async function download() {
    setExporting(true);
    setFailed(false);
    try {
      const { blob, filename } = await exportLogSession(selectedId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4" data-log-ignore>
      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="enable-session-logs" className="text-body font-medium">{t("settings.enableLogs")}</label>
          <p className="mt-1 text-small text-muted-foreground">{t("settings.logsDescription")}</p>
        </div>
        <Switch id="enable-session-logs" className="mt-1 shrink-0" checked={enabled} onCheckedChange={setLogsEnabled} />
      </div>
      {sessions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label={t("settings.logSession")}
            value={selectedId}
            onChange={(event) => select(event.target.value)}
          >
            {sessions.map(({ id, startedAt }) => (
              <option value={id} key={id}>{new Date(startedAt).toLocaleString(document.documentElement.lang)}</option>
            ))}
          </NativeSelect>
          <Button type="button" variant="outline" disabled={exporting || !selectedId} onClick={() => void download()}>
            {t("settings.downloadLog")}
          </Button>
        </div>
      ) : (
        <p className="text-small text-muted-foreground">{t("settings.noLogs")}</p>
      )}
      {(!available || failed) && <p role="alert" className="text-small text-destructive">{t("settings.logsUnavailable")}</p>}
    </div>
  );
}
