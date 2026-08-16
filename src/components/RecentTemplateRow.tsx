import { TemplateListRow } from "@/components/TemplateListRow";
import type { TemplateCatalogItem } from "@/lib/catalog";
import { formatRelative } from "@/lib/format";
import { useLocale, useT } from "@/i18n";

export function RecentTemplateRow({ item }: { item: TemplateCatalogItem }) {
  const t = useT();
  const locale = useLocale();

  return (
    <TemplateListRow item={item}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium group-hover:text-accent-ink">
          {item.filename}
        </span>
        <span className="block text-micro text-muted-foreground">
          {t("templatesList.pages", { count: item.page_count })} ·{" "}
          {item.field_count === 0
            ? t("templatesList.noFieldsYet")
            : t("templatesList.fieldsCount", { count: item.field_count })}{" "}
          · v{item.summary.current_version}
        </span>
      </span>
      <span className="hidden shrink-0 tabular-nums text-micro text-muted-foreground sm:block">
        {formatRelative(item.summary.updated_at, locale)}
      </span>
    </TemplateListRow>
  );
}
