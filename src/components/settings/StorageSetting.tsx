import { Database } from "lucide-react";
import { SettingChoice } from "@/components/settings/SettingChoice";
import { useT } from "@/i18n";

export function StorageSetting() {
  const t = useT();
  const local = {
    value: "local" as const,
    label: t("settings.storage.local"),
    hint: t("settings.storage.localHint"),
  };
  return (
    <SettingChoice
      label={t("settings.storage.label")}
      icon={Database}
      value="local"
      options={[local]}
    />
  );
}
