import { FilePlus2, FileUp, Loader2 } from "lucide-react";
import { useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { isPdfFile, useCreateTemplate } from "@/lib/useCreateTemplate";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export function CreateTemplateDialog({
  trigger,
  open: openProp,
  onOpenChange,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const { create, createBlank, busy } = useCreateTemplate();

  const pick = (next: File | null) => {
    if (!next) return;
    if (!isPdfFile(next)) {
      toast.error(t("errors.needPdf"));
      return;
    }
    setFile(next);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    pick(e.dataTransfer.files[0] ?? null);
  };

  const startBlank = async () => {
    if (await createBlank()) {
      setOpen(false);
      setFile(null);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    if (await create(file)) {
      setOpen(false);
      setFile(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) {
          setOpen(next);
          if (!next) setFile(null);
        }
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t("newTemplate.title")}</DialogTitle>
          </DialogHeader>
          <button
            type="button"
            disabled={busy}
            className={cn(
              "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-10 text-center transition-colors disabled:cursor-wait",
              dragOver
                ? "border-accent-line bg-accent-soft"
                : "border-border hover:border-muted-foreground/50 hover:bg-elevated/50",
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
          >
            <FileUp
              className={cn("size-7", dragOver ? "text-accent-ink" : "text-muted-foreground")}
              strokeWidth={1.5}
              aria-hidden
            />
            <span className="text-ui font-medium">
              {file ? file.name : t("newTemplate.dropHere")}
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
          <DialogFooter className="sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void startBlank()}
            >
              <FilePlus2 className="size-4" />
              {t("newTemplate.blank")}
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={!file || busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("common.create")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
