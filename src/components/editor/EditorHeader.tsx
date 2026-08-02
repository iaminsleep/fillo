import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  Eye,
  Printer,
  Loader2,
  Magnet,
  Maximize2,
  MoveHorizontal,
  PenLine,
  PencilRuler,
  MousePointer2,
  Redo2,
  History as HistoryIcon,
  Save,
  ScanSearch,
  SquareDashed,
  MoreHorizontal,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { useEditorStore, useFillStore } from "@/stores/StoreProvider";
import { useState, type ComponentProps } from "react";
import { BackButton } from "@/components/layout/BackButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BindingOffer } from "@/components/editor/BindingOffer";
import { SnippetsDialog } from "@/components/editor/SnippetsDialog";
import { CarryOffer } from "@/components/editor/CarryOffer";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useAccess } from "@/sdk/instance";
import { canDesign } from "@/sdk/access";
import { useT } from "@/i18n";

export function EditorHeader({
  filename,
  fieldCount,
  filledCount,
  saving,
  detecting,
  rendering,
  downloadUrl,
  onOpenVersions,
  onDetect,
  onSave,
  onCreateVersion,
  onEnterFill,
  onExitFill,
  onClearFill,
  onPreview,
  onPrint,
  onBuild,
  tools = true,
  compactActions = false,
}: {
  filename: string;
  fieldCount: number;
  filledCount: number;
  saving: boolean;
  detecting: boolean;
  rendering: boolean;
  downloadUrl: string | null;
  onOpenVersions: () => void;
  onDetect: () => void;
  onSave: () => void;
  onCreateVersion: () => void;
  onEnterFill: () => void;
  onExitFill: () => void;
  onClearFill: () => void;
  onPreview: () => void;

  onPrint: () => void;

  onBuild: () => void;

  tools?: boolean;

  compactActions?: boolean;
}) {
  const t = useT();
  const mode = useEditorStore((s) => s.mode);
  const currentVersion = useEditorStore((s) => s.currentVersion);

  const filling = mode === "fill";
  const access = useAccess();

  const actions = (
    <div className="flex items-center gap-1.5 justify-self-end">
      {compactActions ? (
        <>
          <Button
            size="sm"
            onClick={filling ? onBuild : onCreateVersion}
            disabled={rendering || saving}
          >
            {(rendering || saving) && (
              <Loader2 className="size-3.5 animate-spin" />
            )}
            {filling ? t("header.build") : t("header.version")}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("header.moreActions")}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {filling ? (
                <>
                  <DropdownMenuItem onClick={onPrint} disabled={rendering}>
                    <Printer className="size-4" />
                    {t("print.action")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={onPreview}
                    disabled={rendering}
                  >
                    <Eye className="size-4" />
                    {t("header.preview")}
                  </DropdownMenuItem>
                  {downloadUrl && (
                    <DropdownMenuItem asChild>
                      <a href={downloadUrl} download>
                        <Download className="size-4" />
                        {t("common.download")}
                      </a>
                    </DropdownMenuItem>
                  )}
                </>
              ) : (
                <DropdownMenuItem onClick={onSave} disabled={saving}>
                  <Save className="size-4" />
                  {t("header.saveDraft")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : filling ? (
        <>
          {downloadUrl && (
            <Button size="sm" variant="outline" asChild>
              <a href={downloadUrl} download>
                <Download className="size-3.5" />
                {t("common.download")}
              </a>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={onPreview}
            disabled={rendering}
          >
            <Eye className="size-3.5" />
            {t("header.preview")}
          </Button>

          <Button size="sm" variant="outline" onClick={onPrint} disabled={rendering}>
            <Printer className="size-3.5" />
            {t("print.action")}
          </Button>
          <Button size="sm" onClick={onBuild} disabled={rendering}>
            {rendering && <Loader2 className="size-3.5 animate-spin" />}
            {rendering ? t("header.building") : t("header.buildPdf")}
          </Button>
        </>
      ) : (
        <>
          <Button
            size="sm"
            variant="outline"
            onClick={onSave}
            disabled={saving}
          >
            <Save className="size-3.5" />
            {t("header.saveDraft")}
          </Button>
          <Button size="sm" onClick={onCreateVersion} disabled={saving}>
            {t("editor.createVersion")}
          </Button>
        </>
      )}
    </div>
  );

  return (
    <header className="relative z-10 shrink-0 border-b border-line bg-surface">
      <div className={cn(
        "grid min-h-14 items-center",
        compactActions
          ? "grid-cols-[minmax(0,1fr)_auto_auto] gap-1.5 px-2"
          : "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-4 px-4",
      )}>
        <div className="flex min-w-0 items-center gap-2">
          <BackButton fallback="/templates" />
          <h1 className="min-w-0 truncate text-body font-semibold" title={filename}>
            {filename}
          </h1>
          {!compactActions && (
            <button
              type="button"
              className="shrink-0 rounded-sm"
              onClick={onOpenVersions}
              aria-label={t("header.versions")}
            >
              <Badge variant="secondary" className="gap-1 pr-1 tabular-nums">
                v{currentVersion}
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </Badge>
            </button>
          )}
        </div>

        <div className="justify-self-center">
          {canDesign(access) && (
            <ModeSwitch
              filling={filling}
              canFill={fieldCount > 0}
              compact={compactActions}
              onFill={onEnterFill}
              onDesign={onExitFill}
            />
          )}
        </div>

        {actions}
      </div>

      {tools && (
        <div className="border-t border-line bg-background px-4 py-1">
          <div data-testid="editor-command-bar" className="mx-auto flex min-h-9 w-fit flex-wrap items-center justify-center gap-1.5">
            <EditorTools
              filling={filling}
              fieldCount={fieldCount}
              filledCount={filledCount}
              detecting={detecting}
              onDetect={onDetect}
              onClearFill={onClearFill}
            />
          </div>
        </div>
      )}
    </header>
  );
}

function ModeSwitch({
  filling,
  canFill,
  compact = false,
  onFill,
  onDesign,
}: {
  filling: boolean;
  canFill: boolean;

  compact?: boolean;
  onFill: () => void;
  onDesign: () => void;
}) {
  const t = useT();
  const base = cn(
    "relative flex items-center justify-center gap-1.5 text-ui font-medium transition-colors focus-visible:z-10",
    "disabled:cursor-not-allowed disabled:opacity-45",
    compact ? "h-8 w-9" : "h-8 px-3",
  );

  const on = "selected-control";
  const off = "text-muted-foreground hover:bg-surface-raised hover:text-foreground";
  return (
    <div
      className="flex items-center rounded-md bg-elevated"
      role="group"
      aria-label={t("header.mode")}
    >
      <button
        type="button"
        className={cn(base, "rounded-l-md", filling ? off : on)}
        aria-pressed={!filling}
        onClick={onDesign}
        aria-label={t("header.markup")}
      >

        <PencilRuler className="size-4 shrink-0" aria-hidden />
        {!compact && t("header.markup")}
      </button>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">
            <button
              type="button"
              className={cn(base, "rounded-r-md", filling ? on : off)}
              aria-pressed={filling}
              disabled={!canFill}
              onClick={onFill}
              aria-label={t("header.filling")}
            >
              <PenLine className="size-4 shrink-0" aria-hidden />
              {!compact && t("header.filling")}
            </button>
          </span>
        </TooltipTrigger>
        {!canFill && <TooltipContent>{t("editor.markUpFirst")}</TooltipContent>}
      </Tooltip>
    </div>
  );
}

function SnippetsButton() {
  const t = useT();
  const field = useEditorStore((state) => {
    if (!state.selectedFieldId) return undefined;
    for (const page of state.pages) {
      const selected = page.fields.find((field) => field.id === state.selectedFieldId);
      if (selected) return selected;
    }
    return undefined;
  });
  const [open, setOpen] = useState(false);

  if (!field || field.type === "checkbox" || field.type === "signature") return null;

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="text-muted-foreground"
        onClick={() => setOpen(true)}
      >

        <Bookmark className="size-3.5" />
        {t("snippets.list")}
      </Button>
      <SnippetsDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function ToolButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "selected" : "ghost"}
      className="relative rounded-none first:rounded-l-md last:rounded-r-md focus-visible:z-10"
      aria-pressed={active}
      onClick={onClick}
    >
      <Icon className="size-4" />
      {label}
    </Button>
  );
}

function IconBtn({
  label,
  icon: Icon,
  ...props
}: ComponentProps<typeof Button> & { label: string; icon: LucideIcon }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            {...props}
            aria-label={label}
          >
            <Icon className="size-3.5" />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function ViewCapsule({
  pageCount,
  scalePct,
  compact = false,
  onZoom,
  onZoomMode,
}: {
  pageCount: number;
  scalePct: number;

  compact?: boolean;
  onZoom: (delta: number) => void;
  onZoomMode: (mode: "fit-width" | "fit-page") => void;
}) {
  const t = useT();
  const currentPage = useEditorStore((s) => s.currentPage);
  const setCurrentPage = useEditorStore((s) => s.setCurrentPage);

  return (

    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 z-30 flex justify-center",
        compact ? "bottom-2" : "bottom-4",
      )}
    >
      <div
        data-testid="view-capsule"
        className="material-float pointer-events-auto flex items-center gap-0.5 rounded-full border border-border px-1.5 py-1"
      >
        {compact ? (
          <>
            <IconBtn
              label={t("header.fitWidth")}
              onClick={() => onZoomMode("fit-width")}
              icon={MoveHorizontal}
            />
            <IconBtn
              label={t("header.fitPage")}
              onClick={() => onZoomMode("fit-page")}
              icon={Maximize2}
            />
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="hidden lg:inline-flex"
              onClick={() => onZoomMode("fit-width")}
            >
              {t("header.fitWidth")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="hidden xl:inline-flex"
              onClick={() => onZoomMode("fit-page")}
            >
              {t("header.fitPage")}
            </Button>
          </>
        )}
        <IconBtn
          label={t("header.zoomOut")}
          onClick={() => onZoom(-10)}
          icon={ZoomOut}
        />
        <span
          className={cn(
            "text-center text-ui tabular-nums text-muted-foreground",
            compact ? "w-10" : "w-11",
          )}
        >
          {Math.round(scalePct)}%
        </span>
        <IconBtn
          label={t("header.zoomIn")}
          onClick={() => onZoom(10)}
          icon={ZoomIn}
        />

        <Separator orientation="vertical" className="mx-1 h-5" />

        <IconBtn
          label={t("header.prevPage")}
          disabled={currentPage <= 1}
          onClick={() => setCurrentPage(currentPage - 1)}
          icon={ChevronLeft}
        />
        <span className="min-w-14 text-center text-ui tabular-nums text-muted-foreground">
          {currentPage} / {pageCount}
        </span>
        <IconBtn
          label={t("header.nextPage")}
          disabled={currentPage >= pageCount}
          onClick={() => setCurrentPage(currentPage + 1)}
          icon={ChevronRight}
        />
      </div>
    </div>
  );
}

export function EditorTools({
  filling,
  fieldCount,
  filledCount,
  detecting,
  onDetect,
  onClearFill,
  stacked = false,
  currentVersion,
  onOpenVersions,
  onSave,
  saving = false,
}: {
  filling: boolean;
  fieldCount: number;
  filledCount: number;
  detecting: boolean;
  onDetect: () => void;
  onClearFill: () => void;

  stacked?: boolean;

  currentVersion?: number;
  onOpenVersions?: () => void;
  onSave?: () => void;
  saving?: boolean;
}) {
  const t = useT();
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const setSnapEnabled = useEditorStore((s) => s.setSnapEnabled);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const fillUndo = useFillStore((s) => s.undo);
  const fillRedo = useFillStore((s) => s.redo);
  const fillPastLen = useFillStore((s) => s.past.length);
  const fillFutureLen = useFillStore((s) => s.future.length);
  const percent =
    fieldCount === 0 ? 0 : Math.round((filledCount / fieldCount) * 100);

  const wrap = (children: React.ReactNode) =>
    stacked ? (
      <div
        className={cn(
          "flex flex-col gap-1.5 px-4 pb-5 pt-2",
          "[&_button]:h-11 [&_button]:w-full [&_button]:justify-start",
          "[&_[data-tool-group]]:w-full [&_[data-tool-group]_button]:flex-1",
          "[&_[data-tool-group]_button]:justify-center",
        )}
      >
        {children}
      </div>
    ) : (
      <>{children}</>
    );

  const shelf = stacked && (onOpenVersions || onSave) && (
    <>
      {onOpenVersions && currentVersion !== undefined && (
        <Button type="button" size="sm" variant="ghost" onClick={onOpenVersions}>
          <HistoryIcon className="size-4" />
          {t("header.versions")}
          <span className="ml-auto tabular-nums text-micro text-muted-foreground">v{currentVersion}</span>
        </Button>
      )}
      {onSave && !filling && (
        <Button type="button" size="sm" variant="ghost" onClick={onSave} disabled={saving}>
          <Save className="size-4" />
          {t("header.saveDraft")}
        </Button>
      )}
      <Separator className="my-1" />
    </>
  );

  return wrap(
    <>
      {shelf}
      {filling ? (
        <>
          <div className={cn("flex items-center gap-2", stacked ? "w-full py-1.5" : "w-52 shrink-0")}>
            <span
              className="h-1 flex-1 overflow-hidden rounded-full bg-border"
              aria-hidden
            >
              <span
                className="block h-full rounded-full bg-accent-line transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="text-micro tabular-nums text-muted-foreground">
              {filledCount}/{fieldCount}
            </span>
          </div>
          {!stacked && <Separator orientation="vertical" className="mx-1 h-5" />}

          <div data-tool-group className="flex items-center gap-1.5">
            <IconBtn
              label={t("header.undo")}
              onClick={fillUndo}
              disabled={fillPastLen === 0}
              icon={Undo2}
            />
            <IconBtn
              label={t("header.redo")}
              onClick={fillRedo}
              disabled={fillFutureLen === 0}
              icon={Redo2}
            />
          </div>
          <CarryOffer />
          <SnippetsButton />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground"
            onClick={onClearFill}
          >
            <Eraser className="size-3.5" />
            {t("header.clear")}
          </Button>
        </>
      ) : (
        <>
          <BindingOffer />
          <div data-tool-group className="flex items-center rounded-md bg-elevated">
            <ToolButton
              active={tool === "draw"}
              icon={SquareDashed}
              label={t("header.draw")}
              onClick={() => setTool("draw")}
            />
            <ToolButton
              active={tool === "select"}
              icon={MousePointer2}
              label={t("header.select")}
              onClick={() => setTool("select")}
            />
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={detecting}
            onClick={onDetect}
          >
            {detecting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ScanSearch className="size-4" />
            )}
            {t("header.suggestFields")}
          </Button>
          <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-3 text-ui font-medium text-muted-foreground hover:bg-elevated hover:text-foreground">
            <Switch
              checked={snapEnabled}
              onCheckedChange={setSnapEnabled}
              aria-label={t("header.snap")}
            />
            <Magnet className="size-3.5" aria-hidden />
            {t("header.grid")}
          </label>
          <Separator orientation="vertical" className="mx-1 h-5" />
          <IconBtn label={t("header.undo")} onClick={undo} icon={Undo2} />
          <IconBtn label={t("header.redo")} onClick={redo} icon={Redo2} />
        </>
      )}
    </>,
  );
}
