import { useReportError } from "@/sdk/reportError";
import { FileUp } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StorageError, userFacingStorageMessage, useStorage } from "@/storage";
import { useT } from "@/i18n";

export function TemplateImportButton({ onImported }: { onImported?: () => void }) {
  const t = useT();
  const storage = useStorage();
  const reportError = useReportError();
  const zipRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (file: Blob, pdf?: Blob) => {
    setBusy(true);
    try {
      await storage.importTemplate(file, pdf);
      toast.success(t("exchange.imported"));
      setPending(null);
      onImported?.();
    } catch (e) {
      const message = userFacingStorageMessage(e, t);

      if (e instanceof StorageError && e.key === "errors.templateFileNoBlank") {
        setPending(file);
        toast.message(t("exchange.noBlankInFile"));
        pdfRef.current?.click();
      } else {
        toast.error(message);
        reportError(e);
        setPending(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => zipRef.current?.click()}
      >
        <FileUp className="size-4" />
        {t("exchange.importTemplate")}
      </Button>
      <input
        ref={zipRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void load(f);
        }}
      />
      <input
        ref={pdfRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f && pending) void load(pending, f);
        }}
      />
    </>
  );
}

export function useTemplateExport() {
  const t = useT();
  const storage = useStorage();
  const reportError = useReportError();

  return useCallback(
    async (templateId: string, name: string, withPdf: boolean): Promise<void> => {
      try {
        const blob = await storage.exportTemplate(templateId, { withPdf });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name.replace(/\.pdf$/i, "")}${withPdf ? "" : t("exchange.markupSuffix")}.zip`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(withPdf ? t("exchange.savedWithBlank") : t("exchange.savedWithoutBlank"));
      } catch (e) {
        toast.error(userFacingStorageMessage(e, t));
        reportError(e);
      }
    },
    [storage, reportError, t],
  );
}
