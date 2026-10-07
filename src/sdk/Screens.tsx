import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { refreshBorrowedStyles } from "./FilloRoot";
import { EditorStoresProvider } from "@/stores/StoreProvider";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardPage } from "@/pages/DashboardPage";
import { EditorPage } from "@/pages/EditorPage";
import { GeneratedPage } from "@/pages/GeneratedPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { TemplatesPage } from "@/pages/TemplatesPage";

export default function Screens() {

  useEffect(() => {
    refreshBorrowedStyles();
  }, []);

  return (

    <EditorStoresProvider>
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/documents" element={<GeneratedPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="/editor/:templateId" element={<EditorPage />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>

      <Toaster position="bottom-right" />
    </EditorStoresProvider>
  );
}
