import type { ReactNode } from "react";
import { WorkspaceBackupPanel } from "@/components/WorkspaceBackupPanel";
import { Page } from "@/components/layout/Page";
import { AboutEditor } from "@/components/settings/AboutEditor";
import { AppearanceSetting } from "@/components/settings/AppearanceSetting";
import { useAppAppearance } from "@/components/settings/AppAppearance";
import { DeleteEverything } from "@/components/settings/DeleteEverything";
import { LanguageSetting } from "@/components/settings/LanguageSetting";
import { LogsSetting } from "@/components/settings/LogsSetting";
import { SpeechSetting } from "@/components/settings/SpeechSetting";
import { StorageSetting } from "@/components/settings/StorageSetting";
import { useT } from "@/i18n";
import { canDesign } from "@/sdk/access";
import { useAccess } from "@/sdk/instance";

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-border bg-surface">
      <h2 className="border-b border-line px-5 py-4 text-title font-semibold">{title}</h2>
      <div className="space-y-6 px-5 py-5">{children}</div>
    </section>
  );
}

export function SettingsPage() {
  const t = useT();
  const canWrite = canDesign(useAccess());
  const appearance = useAppAppearance();

  return (
    <Page title={t("settings.title")}>
      <div className="grid max-w-4xl gap-4">
        {appearance && (
          <SettingsGroup title={t("settings.appearance")}>
            <AppearanceSetting />
            <LanguageSetting />
          </SettingsGroup>
        )}
        <SettingsGroup title={t("settings.editor")}>
          {!appearance && <LanguageSetting />}
          <SpeechSetting />
        </SettingsGroup>
        <SettingsGroup title={t("settings.files")}>
          <StorageSetting />
          <WorkspaceBackupPanel />
          {canWrite && <DeleteEverything />}
        </SettingsGroup>
        {appearance && (
          <SettingsGroup title={t("settings.sessionLogs")}>
            <LogsSetting />
          </SettingsGroup>
        )}
        <AboutEditor />
      </div>
    </Page>
  );
}
