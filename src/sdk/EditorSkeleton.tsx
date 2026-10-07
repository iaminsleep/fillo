import { useT } from "@/i18n";

export function EditorSkeleton() {
  const t = useT();
  return (
    <div
      className="@container flex h-full min-h-0 flex-col gap-2.5 p-2.5"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{t("loading.editor")}</span>
      <div className="h-12 shrink-0 rounded-lg border border-border bg-elevated/40" />
      <div className="flex min-h-0 flex-1 gap-2.5">

        <div className="hidden w-56 shrink-0 rounded-lg border border-border bg-elevated/40 @3xl:block" />
        <div className="flex min-h-0 flex-1 items-start justify-center rounded-lg border border-line/70">

          <div className="mt-6 aspect-[210/297] w-[min(60%,420px)] rounded-sm bg-elevated/50" />
        </div>
        <div className="hidden w-64 shrink-0 rounded-lg border border-border bg-elevated/40 @5xl:block" />
      </div>
    </div>
  );
}
