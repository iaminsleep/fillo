import { Info } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SettingHeading } from "@/components/settings/SettingHeading";
import { PoweredByFillo } from "@/components/editor/PoweredByFillo";
import { Separator } from "@/components/ui/separator";
import { useT } from "@/i18n";
import { useMetadata } from "@/sdk/metadata";

export function AboutEditor() {
  const t = useT();
  const { product, sdkVersion } = useMetadata();

  return (
    <section className="space-y-3">
      <SettingHeading icon={Info}>{t("settings.about.title")}</SettingHeading>

      <div className="flex items-center gap-2.5">
        <BrandMark className="size-6" />
        <div>
          <p className="text-body font-medium">{product}</p>
          <p className="text-small text-muted-foreground" data-testid="editor-version">
            {t("settings.about.version", { version: sdkVersion })}
          </p>
        </div>
      </div>

      <Separator className="max-w-xs" />
      <PoweredByFillo withArrow className="text-small" />
    </section>
  );
}
