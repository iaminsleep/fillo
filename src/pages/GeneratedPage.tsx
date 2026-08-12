import { Download, ExternalLink, FileOutput, Printer, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { Page } from "@/components/layout/Page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatRelative } from "@/lib/format";
import { useGeneratedFile } from "@/lib/useGeneratedFile";
import { useStorage, workspaceFor, type GeneratedDocumentRecord } from "@/storage";
import { useLocale, useT } from "@/i18n";
import { SearchInput } from "@/components/SearchInput";

function subjectsOf(item: GeneratedDocumentRecord): string | null {
  const labels = Object.values(item.subject_labels ?? {}).filter(Boolean);
  return labels.length > 0 ? labels.join(", ") : null;
}

export function GeneratedPage() {
  const t = useT();
  const locale = useLocale();
  const storage = useStorage();
  const [items, setItems] = useState<GeneratedDocumentRecord[]>([]);
  const [query, setQuery] = useState("");
  const empty = items.length === 0;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;

    return items.filter(
      (item) =>
        item.filename.toLowerCase().includes(q) ||
        item.template_name.toLowerCase().includes(q) ||
        (subjectsOf(item) ?? "").toLowerCase().includes(q),
    );
  }, [items, query]);
  const { open, download, print } = useGeneratedFile();

  useEffect(() => {
    void storage.listGeneratedDocuments().then(setItems);
  }, [storage]);

  const remove = async (id: string) => {
    await storage.removeGeneratedDocument(id);
    workspaceFor(storage).revokeGeneratedUrl(id);
    setItems(await storage.listGeneratedDocuments());
  };

  return (
    <Page
      title={t("documents.title")}
    >
      {empty ? (
        <EmptyState
          icon={FileOutput}
          title={t("documents.emptyTitle")}
          description={t("documents.emptyBody")}
          action={
            <Button asChild variant="outline">
              <Link to="/templates">{t("documents.toTemplates")}</Link>
            </Button>
          }
        />
      ) : (
        <>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholderKey="documents.search"
            labelKey="documents.searchLabel"
          />
          <p className="text-micro text-muted-foreground">
            {query
              ? t("documents.filteredCount", { shown: shown.length, total: items.length })
              : t("documents.count", { count: items.length })}
          </p>
        </div>
        <Card className="overflow-hidden">
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead>{t("documents.colDocument")}</TableHead>
                <TableHead className="hidden @min-[900px]:table-cell">{t("documents.colTemplate")}</TableHead>
                <TableHead className="hidden w-28 @min-[620px]:table-cell">{t("documents.colStatus")}</TableHead>
                <TableHead className="hidden @min-[700px]:table-cell">{t("documents.colDate")}</TableHead>
                <TableHead className="w-36 text-right @min-[620px]:w-44">{t("documents.colActions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="min-w-0">
                    <div className="truncate text-body font-semibold" title={item.filename}>{item.filename}</div>
                    {subjectsOf(item) && (
                      <div className="truncate text-micro text-muted-foreground">
                        {subjectsOf(item)}
                      </div>
                    )}
                    <div className="mt-0.5 truncate text-small text-muted-foreground @min-[700px]:hidden">
                      {formatRelative(item.created_at, locale)}
                    </div>
                  </TableCell>
                  <TableCell className="hidden @min-[900px]:table-cell">
                    <Link
                      to={`/editor/${item.template_id}?mode=fill`}
                      className="text-body transition-colors hover:text-accent-ink"
                    >
                      {item.template_name}
                    </Link>
                    <div className="tabular-nums text-micro text-muted-foreground">
                      v{item.template_version}
                    </div>
                  </TableCell>
                  <TableCell className="hidden @min-[620px]:table-cell">
                    <Badge variant="success">{t("documents.ready")}</Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground @min-[700px]:table-cell">
                    <div className="text-body">{formatDateTime(item.created_at, locale)}</div>
                    <div className="text-micro text-muted-foreground">
                      {formatRelative(item.created_at, locale)}
                    </div>
                  </TableCell>
                  <TableCell className="px-2 text-right">
                    <div className="flex justify-end @min-[620px]:gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void open(item.id)}
                        aria-label={t("documents.openPdf")}
                      >
                        <ExternalLink className="size-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void print(item.id)}
                        aria-label={t("print.document")}
                      >
                        <Printer className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void download(item.id, item.filename)}
                        aria-label={t("documents.downloadPdf")}
                      >
                        <Download className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => void remove(item.id)}
                        aria-label={t("documents.removeFromList")}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        {query && shown.length === 0 && (
          <p className="mt-6 text-center text-body text-muted-foreground">
            {t("documents.nothingFound", { query })}
          </p>
        )}
        </>
      )}
    </Page>
  );
}
