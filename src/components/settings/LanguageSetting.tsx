import { Languages } from "lucide-react";
import { SettingHeading } from "@/components/settings/SettingHeading";
import { NativeSelect } from "@/components/ui/native-select";
import { LOCALE_NAMES, SUPPORTED_LOCALES, useLocaleChoice, useT, type Locale } from "@/i18n";

export function LanguageSetting() {
  const t = useT();
  const choice = useLocaleChoice();
  if (!choice) return null;

  return (
    <section className="space-y-1.5">
      <SettingHeading icon={Languages} htmlFor="ui-locale">
        {t("common.language")}
      </SettingHeading>
      <NativeSelect
        id="ui-locale"
        containerClassName="mt-1 w-full max-w-xs"
        value={choice.locale}
        onChange={(e) => choice.choose(e.target.value as Locale)}
      >
        {SUPPORTED_LOCALES.map((locale) => (
          <option key={locale} value={locale}>
            {LOCALE_NAMES[locale]}
          </option>
        ))}
      </NativeSelect>
    </section>
  );
}
