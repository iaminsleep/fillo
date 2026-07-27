import { Eye, Loader2 } from "lucide-react";
import { FillFontOverrideFields } from "@/components/editor/FontFamilyFields";
import { InkColorPicker } from "@/components/editor/InkColorPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n";
import { useFillStore } from "@/stores/StoreProvider";
import { HAND_OPTIONS, type Hand } from "@/types";

export function PrintSetupDialog({
  open,
  onOpenChange,
  rendering,
  onPreview,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rendering: boolean;
  onPreview: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const fontOverride = useFillStore((s) => s.fontOverride);
  const setFontOverride = useFillStore((s) => s.setFontOverride);
  const colorOverride = useFillStore((s) => s.colorOverride);
  const setColorOverride = useFillStore((s) => s.setColorOverride);
  const handOverride = useFillStore((s) => s.handOverride);
  const setHandOverride = useFillStore((s) => s.setHandOverride);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("printSetup.title")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <FillFontOverrideFields value={fontOverride} onChange={setFontOverride} />
          <div className="space-y-1.5">
            <Label>{t("ink.group")}</Label>
            <InkColorPicker
              value={colorOverride}
              onChange={setColorOverride}
              includeTemplate
              allowCustom
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("hand.label")}</Label>

            <Select
              value={handOverride}
              onValueChange={(next) => setHandOverride(next as Hand | "template")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="template">{t("common.asInTemplate")}</SelectItem>
                {HAND_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {t(option.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onPreview} disabled={rendering}>
            <Eye className="size-3.5" />
            {t("header.preview")}
          </Button>

          <Button type="button" onClick={onDone} disabled={rendering}>
            {rendering && <Loader2 className="size-3.5 animate-spin" />}
            {t("common.ready")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
