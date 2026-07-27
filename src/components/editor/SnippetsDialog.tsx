import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useT } from "@/i18n";
import { parseFieldDate } from "@/lib/fieldFormat";
import { useStorage } from "@/storage";
import type { Snippet } from "@/storage/DocumentStorage";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";

export function SnippetsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const storage = useStorage();
  const pages = useEditorStore((s) => s.pages);
  const selectedFieldId = useEditorStore((s) => s.selectedFieldId);
  const setFillValue = useFillStore((s) => s.setValue);
  const [items, setItems] = useState<Snippet[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void storage
      .listSnippets()
      .then((found) => live && setItems(found))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [open, storage]);

  const field = pages.flatMap((p) => p.fields).find((f) => f.id === selectedFieldId) ?? null;

  const insert = (snippet: Snippet) => {
    if (!field) return;

    const text = field.type === "date" ? (parseFieldDate(snippet.text) ?? snippet.text) : snippet.text;
    setFillValue(field.id, text);
    void storage.markSnippetUsed(snippet.id);
    onOpenChange(false);
  };

  const remove = async (id: string) => {
    await storage.deleteSnippet(id);
    setItems((prev) => (prev ?? []).filter((s) => s.id !== id));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("snippets.list")}</DialogTitle>
          <DialogDescription>
            {field ? t("snippets.into", { field: field.label || field.id }) : t("snippets.chooseField")}
          </DialogDescription>
        </DialogHeader>

        {items && items.length === 0 ? (
          <p className="text-body leading-relaxed text-muted-foreground">{t("snippets.none")}</p>
        ) : (
          <ScrollArea className="max-h-96">
            <ul className="space-y-2 pr-2">
              {(items ?? []).map((snippet) => (
                <li key={snippet.id} className="flex items-start gap-2">

                  <button
                    type="button"
                    disabled={!field}
                    onClick={() => insert(snippet)}
                    className="material min-w-0 flex-1 rounded-lg border border-border p-3 text-left text-body leading-relaxed shadow-raised transition-colors hover:border-muted-foreground/30 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {snippet.text}
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("snippets.remove")}
                    onClick={() => void remove(snippet.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
