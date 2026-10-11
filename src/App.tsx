import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppAppearanceProvider } from "@/components/settings/AppAppearance";
import { NavModeProvider } from "@/components/layout/navMode";
import { AppI18nProvider } from "@/i18n";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { EditorSkeleton } from "@/sdk/EditorSkeleton";
import { AppLog } from "@/diagnostics/AppLog";

const AppShell = lazy(() =>
  import("@/components/layout/AppShell").then((m) => ({ default: m.AppShell })),
);
const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const TemplatesPage = lazy(() =>
  import("@/pages/TemplatesPage").then((m) => ({ default: m.TemplatesPage })),
);
const GeneratedPage = lazy(() =>
  import("@/pages/GeneratedPage").then((m) => ({ default: m.GeneratedPage })),
);
const EditorPage = lazy(() =>
  import("@/pages/EditorPage").then((m) => ({ default: m.EditorPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

export default function App() {
  return (
    <AppAppearanceProvider>
      <AppI18nProvider>
        <TooltipProvider delayDuration={250}>
          <BrowserRouter>
            <AppLog>
              <div className="h-full">
                <Suspense fallback={<EditorSkeleton />}>
                  <Routes>
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route element={<NavModeProvider value="top"><AppShell /></NavModeProvider>}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/templates" element={<TemplatesPage />} />
                      <Route path="/documents" element={<GeneratedPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                    </Route>
                    <Route path="/editor/:templateId" element={<EditorPage />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </Suspense>
              </div>
            </AppLog>
          </BrowserRouter>
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </AppI18nProvider>
    </AppAppearanceProvider>
  );
}
