import { Mic } from "lucide-react";
import { SettingChoice } from "@/components/settings/SettingChoice";
import { useT } from "@/i18n";

export function SpeechSetting() {
  const t = useT();

  return (
    <SettingChoice
      label={t("settings.speech.label")}
      icon={Mic}
      value="local"
      options={[
        {
          value: "local",
          label: t("settings.speech.local"),
          hint: t("settings.speech.localHint"),
        },
      ]}
    />
  );
}
