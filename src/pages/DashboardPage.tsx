import { useReportError } from "@/sdk/reportError";
import { Download, FilePlus, FilePlus2, FileText, FileUp, Loader2, Printer, Upload } from "lucide-react";
import { userFacingMessage } from "@/lib/errorMessage";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CreateTemplateDialog } from "@/components/CreateTemplateDialog";
import { ErrorState } from "@/components/EmptyState";
import { TemplateListRow } from "@/components/TemplateListRow";
import { RecentTemplateRow } from "@/components/RecentTemplateRow";
import { Page, SectionHead } from "@/components/layout/Page";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { loadTemplateCatalog, unfinished, type TemplateCatalogItem } from "@/lib/catalog";
import { formatRelative } from "@/lib/format";
import { createSampleTemplate } from "@/lib/sampleForm";
import { useFilloInstance } from "@/sdk/instance";
import { useCreateTemplate } from "@/lib/useCreateTemplate";
import { useGeneratedFile } from "@/lib/useGeneratedFile";
import { useFillo } from "@/sdk/FilloProvider";
import { useStorage, type GeneratedDocumentRecord } from "@/storage";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n";

const RECENT = 5;
const CONTINUE = 3;

export function DashboardPage() {
  const t = useT();
  const storage = useStorage();
  const reportError = useReportError();
  const locale = useLocale();
  const [items, setItems] = useState<TemplateCatalogItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedAll, setGeneratedAll] = useState<GeneratedDocumentRecord[]>([]);

  const reload = useCallback(async () => {
    const catalog = await loadTemplateCatalog(storage);
    setItems(catalog);
    setGeneratedAll(await storage.listGeneratedDocuments());
  }, [storage]);

  const load = useCallback(() => {
    setError(null);
    void reload().catch((e) => {
      setError(userFacingMessage(e, t, "dashboard.loadFailed"));
      reportError(e);
    });
  }, [reload]);

  useEffect(() => {
    load();
  }, [load]);

  const { download, print } = useGeneratedFile();
  const inProgress = items ? unfinished(items).slice(0, CONTINUE) : [];
  const recent = items?.slice(0, RECENT) ?? [];
  const generated = generatedAll.slice(0, 4);
  const firstRun = items !== null && items.length === 0;

  return (
    <Page
      title={t("dashboard.title")}
      actions={
        firstRun ? undefined : (
          <CreateTemplateDialog
            trigger={
              <Button>
                <FilePlus className="size-4" />
                {t("dashboard.createTemplate")}
              </Button>
            }
          />
        )
      }
    >
      {error && <ErrorState message={error} onRetry={load} className="mb-6" />}

      {items === null && !error ? (
        <div className="space-y-6">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : firstRun ? (
        <FirstRun />
      ) : (
        <div className="space-y-6">
          <DropZone />

          {inProgress.length > 0 && (
            <section>
              <SectionHead title={t("dashboard.continue")} />
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {inProgress.map((item) => (
                    <ContinueRow key={item.summary.id} item={item} />
                  ))}
                </ul>
              </Card>
            </section>
          )}

          <div className={cn("grid gap-6", generated.length > 0 && "lg:grid-cols-[1.6fr_1fr]")}>
            <section>
              <SectionHead
                title={t("dashboard.recentTemplates")}
                action={
                  items && items.length > RECENT ? (
                    <Button variant="ghost" size="sm" asChild>
                      <Link to="/templates">{t("dashboard.all", { count: items.length })}</Link>
                    </Button>
                  ) : undefined
                }
              />
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {recent.map((item) => (
                    <RecentTemplateRow key={item.summary.id} item={item} />
                  ))}
                </ul>
              </Card>
            </section>

            {generated.length > 0 && (
              <section>
                <SectionHead
                  title={t("dashboard.builtPdfs")}
                  action={
                    <Button variant="ghost" size="sm" asChild>
                      <Link to="/documents">{t("dashboard.all", { count: generatedAll.length })}</Link>
                    </Button>
                  }
                />
                <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {generated.map((doc) => (
                    <li key={doc.id} className="group flex items-center gap-3 px-4 py-3">
                      <FileText
                        className="size-4 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body">{doc.filename}</p>
                        <p className="text-micro text-muted-foreground">
                          v{doc.template_version} · {formatRelative(doc.created_at, locale)}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("dashboard.printNamed", { name: doc.filename })}
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => void print(doc.id)}
                      >
                        <Printer className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("dashboard.downloadNamed", { name: doc.filename })}
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => void download(doc.id, doc.filename)}
                      >
                        <Download className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
                </Card>
              </section>
            )}
          </div>

            </div>
      )}
    </Page>
  );
}

function BlankSheetButton() {
  const t = useT();
  const { createBlank, busy } = useCreateTemplate();
  return (
    <Button variant="outline" onClick={() => void createBlank()} disabled={busy}>
      <FilePlus2 />
      {t("newTemplate.blank")}
    </Button>
  );
}

function DropZone({ big = false }: { big?: boolean }) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const { create, busy } = useCreateTemplate();

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!busy && file) void create(file);
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-dashed transition-colors",
        dragOver ? "border-accent-line bg-accent-soft" : "border-border bg-surface hover:border-accent-line",
      )}
      onDragOver={(e) => {
        e.preventDefault();
        if (!busy) setDragOver(true);
      }}
      onDragLeave={(e) => {
        const related = e.relatedTarget;
        if (!(related instanceof Node) || !e.currentTarget.contains(related)) setDragOver(false);
      }}
      onDrop={onDrop}
    >
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "group flex w-full items-center gap-4 rounded-lg disabled:cursor-wait",
          big
            ? "min-h-64 flex-col justify-center px-4 py-8 text-center"
            : "min-h-20 px-4 py-4 text-left sm:px-5",
        )}
      >
        <span className={cn("grid shrink-0 place-items-center selected-control", big ? "size-14 rounded-xl" : "size-12 rounded-md")}>
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <FileUp className="size-5" aria-hidden />}
        </span>
        {big ? (
          <>
            <span className={cn(buttonVariants({ variant: "outline" }), "group-hover:border-accent-line")}>
              <Upload aria-hidden />
              {busy ? t("dashboard.reading") : t("dashboard.choosePdf")}
            </span>
            <span className="text-body text-muted-foreground">{t("dashboard.orDropPdf")}</span>
          </>
        ) : (
          <span className="min-w-0">
            <span className="block text-body font-semibold">
              {busy ? t("dashboard.reading") : t("dashboard.dropBlank")}
            </span>
            <span className="mt-1 block text-body text-muted-foreground">{t("dashboard.orClick")}</span>
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void create(file);
        }}
      />
    </div>
  );
}

function ContinueRow({ item }: { item: TemplateCatalogItem }) {
  const t = useT();
  const locale = useLocale();
  const percent =
    item.field_count === 0 ? 0 : Math.round((item.filled_count / item.field_count) * 100);
  const done = item.filled_count >= item.field_count && item.field_count > 0;

  return (
    <TemplateListRow item={item}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-medium group-hover:text-accent-ink">{item.filename}</p>
          <p className="text-micro text-muted-foreground">
            {done ? t("dashboard.readyToBuild") : t("dashboard.draft")}
            {item.draft ? ` · ${formatRelative(new Date(item.draft.updatedAt), locale)}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-micro tabular-nums text-muted-foreground">
            {item.filled_count}/{item.field_count}
          </span>

          <span className="h-1 w-14 overflow-hidden rounded-full bg-border" aria-hidden>
            <span
              className="block h-full rounded-full bg-accent-line transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </span>
        </div>
    </TemplateListRow>
  );
}

function FirstRun() {
  const t = useT();
  const navigate = useNavigate();
  const storage = useStorage();
  const { assetsBaseUrl } = useFillo().config;
  const reportError = useReportError();
  const [loadingSample, setLoadingSample] = useState(false);
  const { embedded } = useFilloInstance();

  const openSample = async () => {
    setLoadingSample(true);
    try {
      navigate(`/editor/${await createSampleTemplate(storage, assetsBaseUrl)}?mode=fill`);
    } catch (e) {

      toast.error(t("dashboard.sampleFailed"));
      reportError(e, { kind: "assets", code: "assets.sample_unavailable" });
      setLoadingSample(false);
    }
  };

  return (
    <div className="grid w-full min-w-0 gap-4">
      <DropZone big />
      {!embedded && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" onClick={() => void openSample()} disabled={loadingSample}>
            {loadingSample ? <Loader2 className="animate-spin" /> : <FileText />}
            {t("dashboard.trySample")}
          </Button>
          <BlankSheetButton />
        </div>
      )}
    </div>
  );
}
