import { useReportError } from "@/sdk/reportError";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  FilePlus,
  FileStack,
  MoreHorizontal,
  Pencil,
  SearchX,
  FileDown,
  Trash2,
} from "lucide-react";
import { userFacingMessage } from "@/lib/errorMessage";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AnchoredTemplatePreview } from "@/components/TemplatePreviewCard";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { CreateTemplateDialog } from "@/components/CreateTemplateDialog";
import { TemplateImportButton, useTemplateExport } from "@/components/TemplateFileExchange";
import { EmptyState, ErrorState } from "@/components/EmptyState";
import { Page } from "@/components/layout/Page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { loadTemplateCatalog, type TemplateCatalogItem } from "@/lib/catalog";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { userFacingStorageMessage, useStorage, workspaceFor } from "@/storage";
import { useLocale, useT } from "@/i18n";
import { SearchInput } from "@/components/SearchInput";

type SortKey = "name" | "updated" | "fields" | "pages" | "version";

export function TemplatesPage() {
  const t = useT();
  const storage = useStorage();
  const reportError = useReportError();
  const exportTemplate = useTemplateExport();
  const locale = useLocale();
  const navigate = useNavigate();
  const [items, setItems] = useState<TemplateCatalogItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [pendingDelete, setPendingDelete] = useState<TemplateCatalogItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [hovered, setHovered] = useState<{ id: string; el: HTMLElement } | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await loadTemplateCatalog(storage));
    } catch (e) {
      setError(userFacingMessage(e, t, "templates.loadFailed"));
      reportError(e);
    }
  }, [storage]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    const next = items.filter((item) => {
      if (!q) return true;

      return item.filename.toLowerCase().includes(q);
    });
    const dir = sortDir === "asc" ? 1 : -1;
    next.sort((a, b) => {
      switch (sortKey) {
        case "name":
          return a.filename.localeCompare(b.filename, "ru") * dir;
        case "fields":
          return (a.field_count - b.field_count) * dir;
        case "pages":
          return (a.page_count - b.page_count) * dir;
        case "version":
          return (a.summary.current_version - b.summary.current_version) * dir;
        default:
          return (
            (new Date(a.summary.updated_at).getTime() - new Date(b.summary.updated_at).getTime()) * dir
          );
      }
    });
    return next;
  }, [items, query, sortKey, sortDir]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const docId = pendingDelete.summary.document_id;

      const generated = (await storage.listGeneratedDocuments()).filter(
        (g) => g.document_id === docId,
      );
      await storage.deleteDocument(docId);
      const workspace = workspaceFor(storage);
      workspace.revokeDocumentUrl(docId);
      for (const g of generated) workspace.revokeGeneratedUrl(g.id);
      setItems(
        (prev) =>
          prev?.filter((item) => item.summary.document_id !== docId) ?? null,
      );
      toast.success(t("templates.deleted"));
      setPendingDelete(null);
    } catch (e) {
      toast.error(userFacingStorageMessage(e, t));
      reportError(e);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Page
      title={t("templates.title")}
      actions={
        <div className="flex flex-wrap gap-2">
          <TemplateImportButton onImported={() => void load()} />
          <CreateTemplateDialog
            trigger={
              <Button>
                <FilePlus className="size-4" />
                {t("dashboard.createTemplate")}
              </Button>
            }
          />
        </div>
      }
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholderKey="templates.search"
          labelKey="templates.searchLabel"
        />
        <p className="text-micro text-muted-foreground">
          {items === null
            ? "…"
            : query
              ? t("templates.filteredCount", { shown: filtered.length, total: items.length })
              : t("templatesList.templates", { count: items.length })}
        </p>
      </div>

      {error && <ErrorState message={error} className="mb-4" />}

      {items === null && !error ? (
        <div className="space-y-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : items && items.length === 0 ? (
        <EmptyState
          icon={FileStack}
          title={t("templates.emptyTitle")}
          description={t("templates.emptyBody")}
          action={
            <CreateTemplateDialog
              trigger={
                <Button>
                  <FilePlus className="size-4" />
                  {t("dashboard.createTemplate")}
                </Button>
              }
            />
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t("templates.nothingFoundTitle")}
          description={t("templates.nothingFoundBody", { query })}
          action={
            <Button variant="outline" onClick={() => setQuery("")}>
              {t("templates.clearSearch")}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
                <SortHead
                  label={t("templates.colName")}
                  active={sortKey === "name"}
                  direction={sortDir}
                  onClick={() => toggleSort("name")}
                  className="@min-[800px]:w-[44%]"
                />
                <SortHead
                  label={t("templates.colPages")}
                  active={sortKey === "pages"}
                  direction={sortDir}
                  onClick={() => toggleSort("pages")} className="w-24 hidden @min-[760px]:table-cell" />
                <SortHead
                  label={t("templates.colFields")}
                  active={sortKey === "fields"}
                  direction={sortDir}
                  onClick={() => toggleSort("fields")}
                  className="w-20"
                />
                <SortHead
                  label={t("templates.colVersion")}
                  active={sortKey === "version"}
                  direction={sortDir}
                  onClick={() => toggleSort("version")} className="w-20 hidden @min-[620px]:table-cell" />
                <SortHead
                  label={t("templates.colChanged")}
                  active={sortKey === "updated"}
                  direction={sortDir}
                  onClick={() => toggleSort("updated")} className="hidden @min-[1000px]:table-cell" />
                <TableHead className="w-12 text-right"> </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => (
                <TableRow
                  key={item.summary.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/editor/${item.summary.id}`)}
                  onMouseEnter={(e) => setHovered({ id: item.summary.id, el: e.currentTarget })}
                  onMouseLeave={() => setHovered((prev) => (prev?.id === item.summary.id ? null : prev))}
                >
                  <TableCell className="min-w-0">
                    {hovered?.id === item.summary.id && (
                      <AnchoredTemplatePreview item={item} anchor={hovered.el} />
                    )}
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/editor/${item.summary.id}`}
                        onClick={(event) => event.stopPropagation()}
                        className="block min-w-0 truncate rounded-sm text-body font-semibold hover:text-accent-ink"
                        title={item.filename}
                      >
                        {item.filename}
                      </Link>
                      {item.filled_count > 0 && (
                        <Badge
                          variant="secondary"
                          className="shrink-0"
                          title={t("templates.draftProgress", { filled: item.filled_count, total: item.field_count })}
                        >
                          {t("templates.draft")}
                        </Badge>
                      )}
                    </div>

                    <div className="mt-0.5 truncate text-small text-muted-foreground @min-[1000px]:hidden">
                      {formatRelative(item.summary.updated_at, locale)}
                    </div>
                  </TableCell>
                  <TableCell className="hidden tabular-nums text-muted-foreground @min-[760px]:table-cell">
                    {item.page_count}
                  </TableCell>
                  <TableCell>
                    {item.field_count === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className="tabular-nums">{item.field_count}</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden tabular-nums text-muted-foreground @min-[620px]:table-cell">
                    v{item.summary.current_version}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground @min-[1000px]:table-cell">
                    {formatDateTime(item.summary.updated_at, locale)}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={t("templates.rowActions", { name: item.filename })}>
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/editor/${item.summary.id}`)}>
                          <Pencil className="size-4" />
                          {t("common.open")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/editor/${item.summary.id}?mode=fill`)}>
                          <FileStack className="size-4" />
                          {t("templates.fill")}
                        </DropdownMenuItem>

                        <DropdownMenuItem
                          onClick={() => void exportTemplate(item.summary.id, item.filename, true)}
                        >
                          <FileDown className="size-4" />
                          {t("templates.exportWithBlank")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => void exportTemplate(item.summary.id, item.filename, false)}
                        >
                          <FileDown className="size-4" />
                          {t("templates.exportMarkupOnly")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setPendingDelete(item)}
                        >
                          <Trash2 className="size-4" />
                          {t("common.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <ConfirmDeleteDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}
        title={t("templates.confirmDeleteTitle")}
        description={
          t("templates.confirmDeleteBody", { name: pendingDelete?.filename ?? "" })
        }
        confirmLabel={t("templates.confirmDeleteAction")}
        busy={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </Page>
  );
}

function SortHead({
  label,
  active,
  direction,
  onClick,
  className,
}: {
  label: string;
  active: boolean;
  direction: "asc" | "desc";
  onClick: () => void;
  className?: string;
}) {

  const Icon = !active ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={onClick}
        aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
        className={cn(
          "inline-flex items-center gap-1 transition-colors",
          active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {label}
        <Icon className={cn("size-3", active ? "opacity-100" : "opacity-50")} aria-hidden />
      </button>
    </TableHead>
  );
}
