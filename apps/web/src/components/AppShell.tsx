import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button, Chip } from "@heroui/react";
import { getPageTitle, SIDEBAR_NAV_ITEMS } from "../routes";
import { ThemeMode } from "../hooks/useTheme";
import { HealthInfo, UserProfile } from "../types";

interface AppShellProps {
  user: UserProfile;
  health: HealthInfo | null;
  apiBaseUrl: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const SIDEBAR_STORAGE_KEY = "remap_sidebar_open";

export default function AppShell({
  user,
  health,
  apiBaseUrl,
  theme,
  onToggleTheme,
  onLogout,
  children,
}: AppShellProps) {
  const { pathname } = useLocation();
  const activeTitle = getPageTitle(pathname);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === null ? true : saved === "true";
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarOpen));
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Collapsible Sidebar */}
      <aside
        className={`shrink-0 border-r border-border bg-surface flex flex-col justify-between transition-all duration-200 overflow-hidden ${
          sidebarOpen ? "w-64" : "w-0 border-r-0"
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div className="w-64 p-5 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold tracking-tight">remap</h1>
              <p className="text-xs text-muted">Interactive Code Reader</p>
            </div>
            <Chip size="sm" variant="soft" color="accent">
              v{health?.version ?? "0.1.0"}
            </Chip>
          </div>

          <nav aria-label="Navigasi utama" className="space-y-1.5">
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const isActive = pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`block w-full text-left px-3.5 py-2.5 rounded-xl transition-colors ${
                    isActive
                      ? "bg-accent text-accent-foreground font-medium shadow-xs"
                      : "hover:bg-default/60 text-foreground"
                  }`}
                >
                  <div className="text-sm">{item.label}</div>
                  <div
                    className={`text-xs ${
                      isActive ? "opacity-80" : "text-muted"
                    }`}
                  >
                    {item.description}
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="w-64 p-4 border-t border-border text-xs text-muted space-y-1">
          <div className="font-medium text-foreground truncate">{user.name}</div>
          <div className="truncate">{user.email}</div>
        </div>
      </aside>

      {/* Content Column: Header + Main + Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header */}
        <header className="h-16 shrink-0 border-b border-border bg-surface/80 backdrop-blur px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              aria-label={sidebarOpen ? "Tutup sidebar" : "Buka sidebar"}
              onPress={() => setSidebarOpen((prev) => !prev)}
            >
              {sidebarOpen ? "◀ Tutup Menu" : "☰ Menu"}
            </Button>
            <h2 className="text-lg font-semibold tracking-tight">
              {activeTitle}
            </h2>
            <Chip size="sm" variant="soft" color="default">
              {health?.mode ?? "web-public"}
            </Chip>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Ubah tema gelap atau terang"
              onPress={onToggleTheme}
            >
              {theme === "dark" ? "☀️ Terang" : "🌙 Gelap"}
            </Button>
            <span className="text-sm text-muted hidden sm:inline">
              Halo, <strong className="text-foreground">{user.name}</strong>
            </span>
            <Button variant="secondary" size="sm" onPress={onLogout}>
              {user.id === "preview" ? "Masuk / Daftar" : "Keluar"}
            </Button>
          </div>
        </header>

        {/* Main */}
        <main className="flex-1 p-6 overflow-y-auto">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>

        {/* Footer */}
        <footer className="h-12 shrink-0 border-t border-border px-6 flex items-center justify-between text-xs text-muted bg-surface/50">
          <span>
            remap v{health?.version ?? "0.1.0"} — Peta baca kode interaktif
          </span>
          <span className="truncate max-w-xs">
            API: {apiBaseUrl || (typeof window !== "undefined" ? window.location.origin : "")}
          </span>
        </footer>
      </div>
    </div>
  );
}
