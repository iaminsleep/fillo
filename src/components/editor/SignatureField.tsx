import { PenLine, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { SignaturePad } from "@/components/editor/SignaturePad";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { signatureUrl, useSignatures } from "@/lib/useSignatures";
import { useStorage } from "@/storage";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

export function SignatureImage({ id, className }: { id: string; className?: string }) {
  const storage = useStorage();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void signatureUrl(storage, id)
      .then((next) => !cancelled && setUrl(next))
      .catch(() => !cancelled && setUrl(null));
    return () => {
      cancelled = true;
    };
  }, [storage, id]);

  if (!url) return null;
  return <img src={url} alt="" className={className} draggable={false} />;
}

export function SignatureField({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const t = useT();
  const { signatures, add, remove } = useSignatures();
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-2">
      {signatures.length === 0 ? (
        <p className="text-small leading-relaxed text-muted-foreground">
          {t("signature.none")}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {signatures.map((signature) => {
            const chosen = value === signature.id;
            return (
              <li key={signature.id} className="relative">
                <button
                  type="button"
                  aria-pressed={chosen}
                  aria-label={t("signature.pick", { name: signature.name })}
                  onClick={() => onChange(chosen ? "" : signature.id)}
                  className={cn(
                    "flex h-16 w-full items-center justify-center rounded-md border bg-white p-1.5 transition-colors",
                    chosen
                      ? "border-accent-line ring-1 ring-accent-line"
                      : "border-border hover:border-muted-foreground/50",
                  )}
                >
                  <SignatureImage id={signature.id} className="max-h-full max-w-full object-contain" />
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("signature.remove", { name: signature.name })}
                  className="absolute -right-1 -top-1 size-6 rounded-full border border-border bg-surface text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    if (chosen) onChange("");
                    void remove(signature.id);
                  }}
                >
                  <Trash2 className="size-3" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setDrawing(true)}>
        {signatures.length === 0 ? <PenLine className="size-3.5" /> : <Plus className="size-3.5" />}
        {t("signature.draw")}
      </Button>

      <Dialog open={drawing} onOpenChange={(next) => !saving && setDrawing(next)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("signature.newTitle")}</DialogTitle>
          </DialogHeader>
          <SignaturePad
            busy={saving}
            onSave={async (png, name) => {
              setSaving(true);
              try {
                const saved = await add(png, name);
                onChange(saved.id);
                setDrawing(false);
              } finally {
                setSaving(false);
              }
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
