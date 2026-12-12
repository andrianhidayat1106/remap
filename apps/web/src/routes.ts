export const ROUTES = {
  ROOT: "/",
  AUTH: "/auth",
  HOME: "/home",
  REPOSITORY: "/repository",
} as const;

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];

export interface SidebarNavItem {
  path: AppRoutePath;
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
    description: "Daftar & jelajahi repo",
  },
];

export function getPageTitle(pathname: string): string {
  if (pathname.startsWith(ROUTES.REPOSITORY)) return "Repository";
  if (pathname.startsWith(ROUTES.HOME)) return "Home Dashboard";
  return "remap";
}
