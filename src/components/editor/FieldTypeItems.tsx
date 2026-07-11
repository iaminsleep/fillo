import { SelectItem } from "@/components/ui/select";
import { useT } from "@/i18n";
import { FIELD_TYPE_KEYS, type FieldType } from "@/types";

export function FieldTypeItems() {
  const t = useT();
  return (
    <>
      {(Object.keys(FIELD_TYPE_KEYS) as FieldType[]).map((type) => (
        <SelectItem key={type} value={type}>
          {t(FIELD_TYPE_KEYS[type])}
        </SelectItem>
      ))}
    </>
  );
}
