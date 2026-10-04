import { useEffect, useMemo } from "react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { allFields, contextValuesForFields } from "./contextValues";
import { useContextSchema, useContextValues } from "./useHostContext";
import { useFillo } from "./FilloProvider";
import { useLocale, useT } from "@/i18n";

export function useContextAutofill(): void {
  const configured = Boolean(useFillo().config.context);
  const subjects = useFillStore((s) => s.subjects);
  const { schema } = useContextSchema();
  const { values } = useContextValues(subjects);
  const pages = useEditorStore((s) => s.pages);
  const mode = useEditorStore((s) => s.mode);
  const applyContext = useFillStore((s) => s.applyContext);

  const locale = useLocale();
  const t = useT();
  const words = useMemo(() => ({ yes: t("common.yes"), no: t("common.no") }), [t]);

  useEffect(() => {
    if (!configured || mode !== "fill") return;
    if (Object.keys(values).length === 0) return;
    const bound = contextValuesForFields(allFields(pages), values, schema, locale, words);
    if (Object.keys(bound).length > 0) applyContext(bound);
  }, [configured, mode, pages, values, schema, applyContext, locale, words]);
}
