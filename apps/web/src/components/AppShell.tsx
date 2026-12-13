import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button, Chip } from "@heroui/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LuBookOpen,
  LuFolderGit2,
  LuLayoutDashboard,
  LuLogOut,
  LuMap,
  LuMoon,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuSun,
} from "react-icons/lu";
import { getPageTitle, ROUTES } from "../routes";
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

const NAV_ITEMS = [
  { path: ROUTES.HOME, label: "Home", Icon: LuLayoutDashboard },
  { path: ROUTES.REPOSITORY, label: "Repository", Icon: LuFolderGit2 },
  { path: ROUTES.DOCS, label: "Dokumentasi", Icon: LuBookOpen },
];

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
      {/* Collapsible macOS-style Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarOpen ? 240 : 0, opacity: sidebarOpen ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className={`shrink-0 bg-surface/90 backdrop-blur-xl flex flex-col justify-between overflow-hidden ${
          sidebarOpen ? "border-r border-border" : "border-r-0"
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div className="w-60 p-4 space-y-6">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[10px] bg-[#007AFF] dark:bg-[#0A84FF] text-white flex items-center justify-center shadow-xs">
                <LuMap className="w-4 h-4" />
              </div>
              <span className="text-[17px] font-semibold tracking-tight">
                remap
              </span>
            </div>
            <Chip size="sm" variant="soft" color="default">
              v{health?.version ?? "0.1.0"}
            </Chip>
          </div>

          <nav aria-label="Navigasi utama" className="space-y-1">
            {NAV_ITEMS.map(({ path, label, Icon }) => {
              const isActive = pathname.startsWith(path);
              return (
                <Link
                  key={path}
                  to={path}
                  className={`flex items-center gap-3 px-3 py-2 rounded-[10px] text-[13px] transition-colors ${
                    isActive
                      ? "bg-[#007AFF] dark:bg-[#0A84FF] text-white font-medium shadow-xs"
                      : "hover:bg-default/60 text-foreground"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="w-60 p-4 border-t border-border flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#5856D6] dark:bg-[#5E5CE6] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 text-xs">
            <div className="font-medium text-foreground truncate">
              {user.name}
            </div>
            <div className="text-muted truncate">{user.email}</div>
          </div>
        </div>
      </motion.aside>

      {/* Content Column: Header + Main + Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Frosted Apple-style Header */}
        <header className="h-14 shrink-0 border-b border-border bg-surface/75 backdrop-blur-xl px-5 flex items-center justify-between gap-4 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              isIconOnly
              aria-label={sidebarOpen ? "Tutup sidebar" : "Buka sidebar"}
              onPress={() => setSidebarOpen((prev) => !prev)}
            >
              {sidebarOpen ? (
                <LuPanelLeftClose className="w-4 h-4" />
              ) : (
                <LuPanelLeftOpen className="w-4 h-4" />
              )}
            </Button>
            <h2 className="text-[15px] font-semibold tracking-tight">
              {activeTitle}
            </h2>
            <Chip size="sm" variant="soft" color="success">
              {health?.mode ?? "web-public"}
            </Chip>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              isIconOnly
              aria-label="Ubah tema"
              onPress={onToggleTheme}
            >
              {theme === "dark" ? (
                <LuSun className="w-4 h-4 text-[#FF9F0A]" />
              ) : (
                <LuMoon className="w-4 h-4 text-[#5856D6]" />
              )}
            </Button>
            <Button variant="secondary" size="sm" onPress={onLogout}>
              <LuLogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </Button>
          </div>
        </header>

        {/* Main with Page Transition */}
        <main className="flex-1 p-6 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="mx-auto max-w-6xl"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="h-10 shrink-0 border-t border-border px-6 flex items-center justify-between text-xs text-muted bg-surface/40">
          <span>remap v{health?.version ?? "0.1.0"}</span>
          <span className="truncate max-w-xs">
            {apiBaseUrl || (typeof window !== "undefined" ? window.location.origin : "")}
          </span>
        </footer>
      </div>
    </div>
  );
}
