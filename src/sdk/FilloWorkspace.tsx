import {
  forwardRef,
  lazy,
  Suspense,
  useEffect,
  useImperativeHandle,
  useRef,
  type MutableRefObject,
} from "react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { I18nProvider, resolveLocale, type Locale } from "@/i18n";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NavModeProvider, type NavMode } from "@/components/layout/navMode";
import { useProvidedFillo } from "./FilloProvider";
import { EditorSkeleton } from "./EditorSkeleton";
import { FilloRoot } from "./FilloRoot";
import { FilloErrorBoundary } from "./FilloErrorBoundary";
import { filloHandle, type EditorController, type FilloHandle } from "./controller";
import { FilloEventsProvider, useFilloEventsRef, type FilloEvents } from "./events";
import type { FilloTheme } from "./theme";
import type { FilloAccess } from "./access";

const Screens = lazy(() => import("./Screens"));

function FollowEntry({ entry }: { entry: string }) {
  const navigate = useNavigate();
  const shown = useRef(entry);
  useEffect(() => {

    if (shown.current === entry) return;
    shown.current = entry;
    navigate(entry);
  }, [entry, navigate]);
  return null;
}

function Embedded({
  entry,
  theme,
  locale,
  events,
  controller,
  access,
  subjects,
  subjectLabels,
  nav,
}: {
  entry: string;
  theme?: FilloTheme;
  locale?: Locale;
  events: FilloEvents;
  controller: MutableRefObject<EditorController | null>;
  access: FilloAccess;
  subjects?: Record<string, string>;
  subjectLabels?: Record<string, string>;
  nav: NavMode;
}) {
  const eventsRef = useFilloEventsRef(events);
  const { config } = useProvidedFillo();

  const chosen = resolveLocale(locale, config.locale);
  return (

    <I18nProvider locale={chosen} overrides={config.translations?.[chosen]}>
      <FilloRoot
        theme={theme}
        locale={chosen}
        controller={controller}
        access={access}
        subjects={subjects}
        subjectLabels={subjectLabels}
      >
        <FilloEventsProvider value={eventsRef}>

          <FilloErrorBoundary
            onError={(error, info) =>
              eventsRef.current.onError?.({
                kind: "editor",
                code: "editor.crashed",
                error,
                componentStack: info.componentStack ?? undefined,
              })
            }
          >
            <TooltipProvider delayDuration={250}>
              <Suspense fallback={<EditorSkeleton />}>
                <NavModeProvider value={nav}>
                  <MemoryRouter initialEntries={[entry]}>
                    <FollowEntry entry={entry} />
                    <Screens />
                  </MemoryRouter>
                </NavModeProvider>
              </Suspense>
            </TooltipProvider>
          </FilloErrorBoundary>
        </FilloEventsProvider>
      </FilloRoot>
    </I18nProvider>
  );
}

export interface FilloWorkspaceProps extends FilloEvents {

  screen?: "overview" | "templates" | "documents" | "settings";

  access?: FilloAccess;

  nav?: NavMode;

  subjects?: Record<string, string>;

  subjectLabels?: Record<string, string>;
  theme?: FilloTheme;

  locale?: Locale;
}

export const FilloWorkspace = forwardRef<FilloHandle, FilloWorkspaceProps>(function FilloWorkspace(
  { screen = "overview", theme, locale, access = "full", nav = "sidebar", subjects, subjectLabels, ...events },
  ref,
) {

  const controller = useRef<EditorController | null>(null);
  useImperativeHandle(ref, () => filloHandle(controller), []);
  const entry = {
    overview: "/dashboard",
    templates: "/templates",
    documents: "/documents",
    settings: "/settings",
  }[screen];
  return (
    <Embedded
      entry={entry}
      theme={theme}
      locale={locale}
      events={events}
      controller={controller}
      access={access}
      subjects={subjects}
      subjectLabels={subjectLabels}
      nav={nav}
    />
  );
});

export interface FilloEditorProps extends FilloEvents {
  templateId: string;
  mode?: "fill" | "layout";

  access?: FilloAccess;

  nav?: NavMode;

  subjects?: Record<string, string>;

  subjectLabels?: Record<string, string>;
  theme?: FilloTheme;

  locale?: Locale;
}

export const FilloEditor = forwardRef<FilloHandle, FilloEditorProps>(function FilloEditor(
  { templateId, mode, theme, locale, access = "full", nav = "sidebar", subjects, subjectLabels, ...events },
  ref,
) {
  const controller = useRef<EditorController | null>(null);
  useImperativeHandle(ref, () => filloHandle(controller), []);
  const query = mode === "fill" ? "?mode=fill" : "";
  return (
    <Embedded
      entry={`/editor/${templateId}${query}`}
      theme={theme}
      locale={locale}
      events={events}
      controller={controller}
      access={access}
      subjects={subjects}
      subjectLabels={subjectLabels}
      nav={nav}
    />
  );
});
