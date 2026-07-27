import { useReportError } from "@/sdk/reportError";
import { useCallback, useEffect, useMemo, useState } from "react";
import { userFacingMessage } from "@/lib/errorMessage";
import { Pin, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { PdfViewer } from "@/components/viewer/PdfViewer";
import { SECTION_LABEL } from "@/components/layout/Page";
import { VisualDiffOverlay } from "@/components/editor/VisualDiffOverlay";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useStorage } from "@/storage";
import type { FieldChangeType, TemplateField, TemplateDiffResponse, TemplateResponse, TemplateVersionSummary } from "@/types";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLocale, useT, type TKey, type Translate } from "@/i18n";

const ALL_CHANGE_TYPES: FieldChangeType[] = ["added", "removed", "moved", "resized", "style_changed"];

const CHANGE_TYPE_KEYS: Record<FieldChangeType, TKey> = {
  added: "versions.diffAdded",
  removed: "versions.diffRemoved",
  moved: "versions.diffMoved",
  resized: "versions.diffResized",
  style_changed: "versions.diffStyled",
};

function autoNameFromChanges(v: TemplateVersionSummary, t: Translate): string {
  const c = v.changes;
  const parts: string[] = [];
  if (c.fields_added) parts.push(t("versions.added", { count: c.fields_added }));
  if (c.fields_removed) parts.push(t("versions.removed", { count: c.fields_removed }));
  if (c.fields_moved) parts.push(t("versions.moved", { count: c.fields_moved }));
  if (c.fields_resized) parts.push(t("versions.resized", { count: c.fields_resized }));
  if (c.styles_changed) parts.push(t("versions.styles", { count: c.styles_changed }));
  return parts.length ? parts.join(" · ") : t("versions.initial");
}

function TemplateFieldsOverlay({ fields, scale }: { fields: TemplateField[]; scale: number }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {fields.map((f) => (
        <div
          key={f.id}
          className="absolute rounded-[1px] border border-field-line bg-field"
          style={{
            left: f.x * scale,
            top: f.y * scale,
            width: f.width * scale,
            height: f.height * scale,
          }}
        />
      ))}
    </div>
  );
}

export function VersionCenterPanel({
  templateId,
  currentVersion,
  currentPage,
  pageWidthPts,
  pageHeightPts,
  pdfUrl,
  isOpen,
  onClose,
  onRestored,
}: {
  templateId: string;
  currentVersion: number;
  currentPage: number;
  pageWidthPts: number;
  pageHeightPts: number;
  pdfUrl: string;
  isOpen: boolean;
  onClose: () => void;
  onRestored: () => void;
}) {
  const t = useT();
  const storage = useStorage();
  const reportError = useReportError();
  const locale = useLocale();
  const navigate = useNavigate();

  const [versions, setVersions] = useState<TemplateVersionSummary[] | null>(null);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);

  const [previewVersion, setPreviewVersion] = useState<number | null>(null);
  const [editingVersion, setEditingVersion] = useState<number | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editDesc, setEditDesc] = useState<string>("");

  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [duplicateName, setDuplicateName] = useState("");
  const [duplicating, setDuplicating] = useState(false);

  const [compareOpen, setCompareOpen] = useState(false);
  const [compareA, setCompareA] = useState<number>(currentVersion);
  const [compareB, setCompareB] = useState<number>(currentVersion);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diff, setDiff] = useState<TemplateDiffResponse | null>(null);

  const [visibleChanges, setVisibleChanges] = useState<Partial<Record<FieldChangeType, boolean>>>({
    added: true,
    removed: true,
    moved: true,
    resized: true,
    style_changed: true,
  });

  const [previewTpl, setPreviewTpl] = useState<TemplateResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const canRestore = useMemo(() => previewVersion != null && previewVersion !== currentVersion, [previewVersion, currentVersion]);

  const loadVersions = useCallback(async () => {
    setVersionsLoading(true);
    setVersionsError(null);
    try {
      const res = await storage.listTemplateVersions(templateId);
      setVersions(res);
      if (res.length > 0) {
        setPreviewVersion((prev) => (prev == null ? res[res.length - 1].version : prev));
      }
    } catch (e) {
      setVersionsError(userFacingMessage(e, t, "versions.loadFailed"));
    } finally {
      setVersionsLoading(false);
    }
  }, [storage, templateId]);

  useEffect(() => {
    if (!isOpen) return;
    void loadVersions();
  }, [isOpen, loadVersions]);

  const selectedVersion = previewVersion ?? currentVersion;
  const selectedSummary = versions?.find((v) => v.version === selectedVersion) ?? null;

  const loadPreview = useCallback(
    async (version: number) => {
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const tpl = await storage.getTemplate(templateId, version);
        setPreviewTpl(tpl);
      } catch (e) {
        setPreviewError(userFacingMessage(e, t, "versions.versionLoadFailed"));
        reportError(e);
      } finally {
        setPreviewLoading(false);
      }
    },
    [storage, templateId],
  );

  useEffect(() => {
    if (!isOpen) return;
    if (previewVersion == null) return;
    void loadPreview(previewVersion);
  }, [isOpen, previewVersion, loadPreview]);

  const selectedPageFields = useMemo(() => {
    if (!previewTpl) return [];
    return previewTpl.content.pages.find((p) => p.page === currentPage)?.fields ?? [];
  }, [previewTpl, currentPage]);

  const refreshVersionsAfterMutation = useCallback(async () => {
    await loadVersions();
  }, [loadVersions]);

  const saveVersionMetadata = useCallback(
    async (version: number) => {
      const name = editName.trim();
      const description = editDesc.trim();
      try {
        await storage.patchTemplateVersion(templateId, version, {
          name: name.length ? name : null,
          description: description.length ? description : null,
        });
        toast.success(t("versions.saved", { version }));
        setEditingVersion(null);
        setEditName("");
        setEditDesc("");
        await refreshVersionsAfterMutation();
      } catch (e) {
        toast.error(userFacingMessage(e, t, "versions.metaFailed"));
        reportError(e);
      }
    },
    [editDesc, editName, refreshVersionsAfterMutation, storage, templateId],
  );

  const toggleCheckpoint = useCallback(
    async (version: number) => {
      const v = versions?.find((x) => x.version === version);
      if (!v) return;
      try {
        await storage.patchTemplateVersion(templateId, version, { is_checkpoint: !v.is_checkpoint });
        toast.success(t("versions.markUpdated", { version }));
        await refreshVersionsAfterMutation();
      } catch (e) {
        toast.error(userFacingMessage(e, t, "versions.markFailed"));
        reportError(e);
      }
    },
    [storage, templateId, versions, refreshVersionsAfterMutation],
  );

  const openEdit = useCallback(
    (v: TemplateVersionSummary) => {
      setEditingVersion(v.version);
      setEditName(v.name ?? "");
      setEditDesc(v.description ?? "");
    },
    [],
  );

  const startRestore = useCallback(async () => {
    if (!previewVersion) return;
    setRestoring(true);
    try {

      const source = versions?.find((v) => v.version === previewVersion);
      await storage.restoreTemplateVersion(
        templateId,
        previewVersion,
        source?.name
          ? t("versions.restoredFrom", { name: source.name })
          : t("versions.restoredVersion", { version: previewVersion }),
      );
      toast.success(t("versions.restoredAsNew"));
      setRestoreConfirmOpen(false);
      onRestored();
      onClose();
    } catch (e) {
      toast.error(userFacingMessage(e, t, "versions.restoreFailed"));
      reportError(e);
    } finally {
      setRestoring(false);
    }
  }, [onClose, onRestored, previewVersion, storage, templateId]);

  const startDuplicate = useCallback(async () => {
    if (!previewVersion) return;
    setDuplicating(true);
    try {
      const res = await storage.duplicateTemplate(templateId, { version: previewVersion, name: duplicateName || null });
      toast.success(t("errors.templateCreated"));
      setDuplicateDialogOpen(false);
      onClose();
      navigate(`/editor/${res.id}`);
    } catch (e) {
      toast.error(userFacingMessage(e, t, "versions.duplicateFailed"));
      reportError(e);
    } finally {
      setDuplicating(false);
    }
  }, [duplicateName, navigate, onClose, previewVersion, storage, templateId]);

  const fetchDiff = useCallback(async () => {
    if (!versions) return;
    if (compareA === compareB) return;
    setDiffLoading(true);
    setDiff(null);
    try {
      const res = await storage.diffTemplateVersions(templateId, compareA, compareB);
      setDiff(res);
    } catch (e) {
      toast.error(userFacingMessage(e, t, "versions.compareFailed"));
      reportError(e);
    } finally {
      setDiffLoading(false);
    }
  }, [compareA, compareB, storage, templateId, versions]);

  useEffect(() => {
    if (!compareOpen) return;
    if (compareA !== compareB) void fetchDiff();
  }, [compareOpen, compareA, compareB, fetchDiff]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-baseline gap-2.5 border-b border-border px-4 py-3">
        <div className="text-title font-semibold tracking-tight">{t("versions.title")}</div>
        <div className="min-w-0 truncate text-small text-muted-foreground">
          {selectedSummary ? (
            <>
              <span className="tabular-nums">v{selectedSummary.version}</span>
              {" · "}
              {selectedSummary.is_checkpoint ? t("versions.checkpointed") : ""}
              {selectedSummary.name ?? autoNameFromChanges(selectedSummary, t)}
            </>
          ) : (
            "…"
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full min-h-0">

          <div className="w-[55%] min-w-0 border-r border-border">
            <div className="px-3 py-2">
              <div className="flex items-center gap-2">
                <div className={SECTION_LABEL}>
                  {t("versions.history")}
                  {versions && <span className="ml-1.5 tabular-nums normal-case">{versions.length}</span>}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="ml-auto"
                  onClick={() => setCompareOpen(true)}
                  disabled={(versions?.length ?? 0) < 2}
                >
                  {diffLoading ? "…" : t("versions.compare")}
                </Button>
              </div>

            </div>
            <ScrollArea className="h-[calc(100%-48px)]">
              {versionsError && <p className="p-3 text-body text-destructive">{versionsError}</p>}
              {versionsLoading && <p className="p-3 text-body text-muted-foreground">{t("versions.loading")}</p>}
              {versions && versions.length === 0 && <p className="p-3 text-body text-muted-foreground">{t("versions.none")}</p>}

              {versions && versions.length > 0 && (
                <ul className="space-y-1 px-2 pb-3" data-testid="version-history">
                  {[...versions].reverse().map((v) => {
                    const isCurrent = v.version === currentVersion;
                    const isSelected = v.version === selectedVersion;
                    const isEditing = editingVersion === v.version;
                    return (
                      <li key={v.version} className="rounded-md">
                        <div
                          className={cn(
                            "flex cursor-pointer items-start gap-2 rounded-md px-2 py-2",
                            isSelected ? "bg-accent-soft" : "hover:bg-elevated/70",
                          )}
                          onClick={() => setPreviewVersion(v.version)}
                        >
                          <span
                            className={cn(
                              "mt-1.5 size-2 shrink-0 rounded-full",
                              isCurrent ? "bg-accent-line" : "bg-border",
                            )}
                            aria-hidden
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="tabular-nums text-body">{`v${v.version}`}</span>
                              {isCurrent && <Badge variant="secondary">{t("versions.current")}</Badge>}
                              {v.is_checkpoint && (
                                <Badge variant="outline" className="gap-1">
                                  <Pin className="size-3" aria-hidden />
                                  {t("versions.marked")}
                                </Badge>
                              )}
                              <span className="ml-auto text-micro text-muted-foreground">{formatDateTime(v.created_at, locale)}</span>
                            </div>
                            <div className="mt-1 truncate text-body font-medium">
                              {v.name ?? autoNameFromChanges(v, t)}
                            </div>
                            <div className="mt-0.5 text-micro text-muted-foreground">
                              {v.description ? v.description : ""}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              className="size-7"
                              aria-label={t("versions.rename")}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEdit(v);
                              }}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant={v.is_checkpoint ? "secondary" : "ghost"}
                              className="size-7"
                              aria-label={t("versions.mark")}
                              onClick={(e) => {
                                e.stopPropagation();
                                void toggleCheckpoint(v.version);
                              }}
                            >
                              <Pin className="size-3.5" />
                            </Button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mx-2 mb-2 rounded-md border border-border bg-surface p-2">
                            <div className="space-y-2">
                              <div className="space-y-1">
                                <div className={SECTION_LABEL}>{t("versions.nameLabel")}</div>
                                <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder={t("versions.namePlaceholder")} />
                              </div>
                              <div className="space-y-1">
                                <div className={SECTION_LABEL}>{t("versions.descriptionLabel")}</div>
                                <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder={t("versions.descriptionPlaceholder")} className="min-h-20" />
                              </div>
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingVersion(null);
                                    setEditName("");
                                    setEditDesc("");
                                  }}
                                >
                                  {t("common.cancel")}
                                </Button>
                                <Button type="button" onClick={() => void saveVersionMetadata(v.version)} disabled={!templateId}>
                                  {t("common.save")}
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </ScrollArea>
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <div className="text-body font-medium">
                  {t("versions.viewing")} <span className="tabular-nums">v{selectedVersion}</span>
                </div>
                <div className="mt-1 truncate text-small text-muted-foreground">
                  {selectedSummary ? (
                    <>
                      {selectedSummary.name ?? autoNameFromChanges(selectedSummary, t)}
                      {" · "}
                      {formatRelative(selectedSummary.created_at, locale)}
                    </>
                  ) : (
                    "…"
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selectedVersion === currentVersion || !selectedSummary}
                  onClick={() => setRestoreConfirmOpen(true)}
                >
                  {t("versions.restore")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDuplicateName(selectedSummary?.name ?? "");
                    setDuplicateDialogOpen(true);
                  }}
                >
                  {t("versions.duplicate")}
                </Button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden">
              {previewError && <p className="p-4 text-body text-destructive">{previewError}</p>}

              <div className="flex h-full min-h-0 flex-col">
                <div className="flex-1 overflow-auto p-4">
                  <div className="rounded-md border border-border bg-surface p-3">
                    <div className="text-small font-medium text-muted-foreground">{t("versions.readOnly")}</div>
                    <div className="mt-2 text-body text-muted-foreground">
                      {selectedSummary ? (
                        <span>
                          {selectedSummary.changes.fields_added ? `+${selectedSummary.changes.fields_added} added · ` : ""}
                          {selectedSummary.changes.fields_removed ? `-${selectedSummary.changes.fields_removed} removed · ` : ""}
                          {selectedSummary.changes.fields_moved ? `${selectedSummary.changes.fields_moved} moved · ` : ""}
                          {selectedSummary.changes.fields_resized ? `${selectedSummary.changes.fields_resized} resized · ` : ""}
                          {selectedSummary.changes.styles_changed ? `${selectedSummary.changes.styles_changed} styles` : ""}
                        </span>
                      ) : (
                        ""
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    {previewLoading && (
                      <div className="mb-2 text-small text-muted-foreground">{t("versions.loadingPreview")}</div>
                    )}
                    <PdfViewer
                      className="h-[52vh]"
                      url={pdfUrl}
                      page={currentPage}
                      pageWidthPts={pageWidthPts}
                      pageHeightPts={pageHeightPts}
                      zoomMode="fit-width"
                    >
                      {(scale) => <TemplateFieldsOverlay fields={selectedPageFields} scale={scale} />}
                    </PdfViewer>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={restoreConfirmOpen} onOpenChange={setRestoreConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("versions.restoreTitle", { version: selectedVersion ?? 0 })}</DialogTitle>
            <DialogDescription>{t("versions.restoreBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRestoreConfirmOpen(false)} disabled={restoring}>
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={() => void startRestore()} disabled={!canRestore || restoring}>
              {restoring ? t("versions.restoring") : t("versions.restore")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={duplicateDialogOpen} onOpenChange={setDuplicateDialogOpen}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("versions.duplicateTitle")}</DialogTitle>
          </DialogHeader>
          <label className="block space-y-2">
            <span className="block text-small font-medium text-muted-foreground">{t("versions.duplicateNameLabel")}</span>
            <Input value={duplicateName} onChange={(e) => setDuplicateName(e.target.value)} />
          </label>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDuplicateDialogOpen(false)} disabled={duplicating}>
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={() => void startDuplicate()} disabled={duplicating}>
              {duplicating ? t("versions.duplicating") : t("versions.duplicateAction")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="!max-w-[1180px] w-[92vw]" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("versions.compareTitle")}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="text-small font-medium text-muted-foreground">{t("versions.versionA")}</div>
                <Select value={String(compareA)} onValueChange={(v) => setCompareA(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(versions ?? []).map((v) => (
                      <SelectItem key={v.version} value={String(v.version)}>
                        v{v.version}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <div className="text-small font-medium text-muted-foreground">{t("versions.versionB")}</div>
                <Select value={String(compareB)} onValueChange={(v) => setCompareB(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(versions ?? []).map((v) => (
                      <SelectItem key={v.version} value={String(v.version)}>
                        v{v.version}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap gap-3 rounded-md border border-border bg-surface p-3">
                {ALL_CHANGE_TYPES.map((change) => (
                  <label
                    key={change}
                    className="flex items-center gap-2 text-small text-muted-foreground"
                  >
                    <Checkbox
                      checked={visibleChanges[change] ?? true}
                      onCheckedChange={(checked) => {
                        setVisibleChanges((prev) => ({ ...prev, [change]: checked === true }));
                      }}
                    />
                    {t(CHANGE_TYPE_KEYS[change])}
                  </label>
                ))}
              </div>

              <div className="rounded-md border border-border bg-surface p-3 text-small text-muted-foreground">
                {diff ? (
                  <div>
                    <div className="text-body font-medium text-foreground">{t("versions.changes")}</div>
                    <div className="mt-1">
                      {diff.changes.fields_added ? `+${diff.changes.fields_added} added · ` : ""}
                      {diff.changes.fields_removed ? `-${diff.changes.fields_removed} removed · ` : ""}
                      {diff.changes.fields_moved ? `${diff.changes.fields_moved} moved · ` : ""}
                      {diff.changes.fields_resized ? `${diff.changes.fields_resized} resized · ` : ""}
                      {diff.changes.styles_changed ? `${diff.changes.styles_changed} styles changed` : ""}
                    </div>
                  </div>
                ) : (
                  <div>
                    {diffLoading
                ? t("versions.computing")
                : compareA === compareB
                  ? t("versions.pickTwoDifferent")
                  : t("versions.pickVersions")}
                  </div>
                )}
              </div>
            </div>

            <div className="flex min-h-[60vh] flex-col gap-3">
              <div className="flex gap-2 text-small text-muted-foreground">
                <span className="flex-1 truncate text-center">{`v${compareA}`}</span>
                <span className="flex-1 truncate text-center">{`v${compareB}`}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <PdfViewer
                    className="h-[60vh]"
                    url={pdfUrl}
                    page={currentPage}
                    pageWidthPts={pageWidthPts}
                    pageHeightPts={pageHeightPts}
                    zoomMode="fit-width"
                  >
                    {(scale) => (
                      <VisualDiffOverlay
                        diffs={diff?.fields ?? []}
                        side="base"
                        scale={scale}
                        currentPage={currentPage}
                        visibleChanges={visibleChanges}
                      />
                    )}
                  </PdfViewer>
                </div>
                <div className="min-w-0">
                  <PdfViewer
                    className="h-[60vh]"
                    url={pdfUrl}
                    page={currentPage}
                    pageWidthPts={pageWidthPts}
                    pageHeightPts={pageHeightPts}
                    zoomMode="fit-width"
                  >
                    {(scale) => (
                      <VisualDiffOverlay
                        diffs={diff?.fields ?? []}
                        side="compare"
                        scale={scale}
                        currentPage={currentPage}
                        visibleChanges={visibleChanges}
                      />
                    )}
                  </PdfViewer>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setCompareOpen(false)}>
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
