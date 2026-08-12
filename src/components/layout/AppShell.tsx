import { FileOutput, FileStack, LayoutGrid, Menu, Settings } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BrandMark } from "@/components/BrandMark";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useNavMode } from "@/components/layout/navMode";
import { useT } from "@/i18n";

const NAV = [
  { to: "/dashboard", key: "nav.overview", icon: LayoutGrid },
  { to: "/templates", key: "nav.templates", icon: FileStack },
  { to: "/documents", key: "nav.documents", icon: FileOutput },
  { to: "/settings", key: "nav.settings", icon: Settings },
] as const;

function NavItems({ horizontal = false, onNavigate }: { horizontal?: boolean; onNavigate?: () => void }) {
  const t = useT();
  return (
    <nav
      className={cn("flex gap-1", horizontal ? "items-center overflow-x-auto scrollbar-none" : "flex-col")}
      aria-label={t("nav.main")}
    >
      {NAV.map(({ to, key, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end
          onClick={onNavigate}
          className={({ isActive }) => cn(
            "flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 text-ui font-medium transition-colors",
            isActive ? "selected-control" : "text-muted-foreground hover:bg-elevated hover:text-foreground",
          )}
        >
          <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {t(key)}
        </NavLink>
      ))}
    </nav>
  );
}

function WorkspaceBrand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/dashboard"
      onClick={onNavigate}
      className="flex min-h-10 w-fit shrink-0 items-center gap-2 rounded-sm text-title leading-none font-semibold tracking-tight"
    >
      <BrandMark className="h-8 w-7" />
      <span>Fillo</span>
    </Link>
  );
}

function WorkspaceMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("nav.openMenu")}>
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="gap-4 p-4">
        <SheetHeader className="sr-only">
          <SheetTitle>{t("nav.navigation")}</SheetTitle>
        </SheetHeader>
        <WorkspaceBrand onNavigate={close} />
        <NavItems onNavigate={close} />
      </SheetContent>
    </Sheet>
  );
}

export function AppShell() {
  const nav = useNavMode();
  const { pathname } = useLocation();

  return (
    <div className="@container h-full min-h-full bg-background">
      <div className={cn(
        "flex h-full min-h-0 flex-col",
        nav === "sidebar" && "@min-[760px]:flex-row",
      )}>
        {nav === "sidebar" && (
          <aside className="hidden w-52 shrink-0 flex-col gap-4 border-r border-line bg-surface p-4 @min-[760px]:flex">
            <WorkspaceBrand />
            <NavItems />
          </aside>
        )}
        {nav !== "none" && (
          <header className={cn(
            "shrink-0 border-b border-line bg-surface",
            nav === "sidebar" && "@min-[760px]:hidden",
          )}>
            <div className="mx-auto flex min-h-16 max-w-7xl items-center gap-3 px-4 @min-[760px]:gap-6 @min-[760px]:px-8">
              <WorkspaceBrand />
              {nav === "top" && (
                <div className="hidden min-w-0 flex-1 @min-[760px]:block">
                  <NavItems horizontal />
                </div>
              )}
              <div className="ml-auto @min-[760px]:hidden"><WorkspaceMenu /></div>
            </div>
          </header>
        )}
        <main key={pathname} className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-background scrollbar-thin">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
