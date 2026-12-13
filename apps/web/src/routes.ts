export const ROUTES = {
  ROOT: "/",
  AUTH: "/auth",
  HOME: "/home",
  REPOSITORY: "/repository",
  REPO_DETAIL: "/repository/:id",
  DOCS: "/docs",
} as const;

export function repoDetailPath(id: string): string {
  return `/repository/${encodeURIComponent(id)}`;
}

export interface SidebarNavItem {
  path: string;
  label: string;
  description: string;
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  {
    path: ROUTES.HOME,
    label: "Home",
    description: "Ringkasan, pin & produktivitas",
  },
  {
    path: ROUTES.REPOSITORY,
    label: "Repository",
    description: "CRUD repo & code viewer",
  },
  {
    path: ROUTES.DOCS,
    label: "Dokumentasi",
    description: "Pasang script & AI prompt",
  },
];

export function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/repository/")) return "Detail Repository";
  if (pathname.startsWith(ROUTES.REPOSITORY)) return "Repository";
  if (pathname.startsWith(ROUTES.DOCS)) return "Dokumentasi";
  if (pathname.startsWith(ROUTES.HOME)) return "Home Dashboard";
  return "remap";
}
