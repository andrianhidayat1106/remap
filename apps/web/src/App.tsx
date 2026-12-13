import { FormEvent, useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { invoke } from "@tauri-apps/api/core";
import {
  Alert,
  Button,
  Card,
  Chip,
  Form,
  Input,
  Label,
  Tabs,
  TextField,
} from "@heroui/react";
import { motion } from "framer-motion";
import {
  LuLogIn,
  LuMap,
  LuMoon,
  LuSun,
  LuUserPlus,
} from "react-icons/lu";
import AppShell from "./components/AppShell";
import DocsPage from "./components/DocsPage";
import HomePage from "./components/HomePage";
import RepoDetailPage from "./components/RepoDetailPage";
import RepositoryPage from "./components/RepositoryPage";
import { useTheme } from "./hooks/useTheme";
import { ROUTES } from "./routes";
import {
  AuthResponse,
  CreateRepoRequest,
  HealthInfo,
  HomeDashboardResponse,
  RepoSummary,
  UpdateRepoRequest,
  UserProfile,
} from "./types";

const TOKEN_STORAGE_KEY = "remap_auth_token";

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function readJsonSafe<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 160)}`);
      }
      throw new Error("Respons server bukan JSON yang valid.");
    }
  }
  if (!res.ok) {
    const errMsg =
      typeof data === "object" && data !== null && "error" in data
        ? String((data as { error: unknown }).error)
        : `HTTP ${res.status} ${res.statusText}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export default function App() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [apiBaseUrl, setApiBaseUrl] = useState<string>("");
  const [apiReady, setApiReady] = useState<boolean>(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [homeData, setHomeData] = useState<HomeDashboardResponse | null>(null);

  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authHeaders = useCallback((): Record<string, string> => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const loadHomeData = useCallback(
    async (base: string) => {
      const res = await fetch(`${base}/api/home`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        setHomeData(await res.json());
      }
    },
    [authHeaders]
  );

  useEffect(() => {
    async function init() {
      try {
        const base = isTauri()
          ? await invoke<string>("get_api_base_url")
          : "";
        setApiBaseUrl(base);

        const healthRes = await fetch(`${base}/api/health`);
        if (healthRes.ok) {
          setHealth(await healthRes.json());
        }

        const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (savedToken) {
          const meRes = await fetch(`${base}/api/auth/me`, {
            headers: { Authorization: `Bearer ${savedToken}` },
          });
          if (meRes.ok) {
            setUser(await meRes.json());
            await loadHomeData(base);
          } else {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setApiReady(true);
      }
    }

    init();
  }, [loadHomeData]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        authTab === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        authTab === "login" ? { email, password } : { name, email, password };

      const res = await fetch(`${apiBaseUrl}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const authData = await readJsonSafe<AuthResponse>(res);
      localStorage.setItem(TOKEN_STORAGE_KEY, authData.token);
      setUser(authData.user);
      setPassword("");
      await loadHomeData(apiBaseUrl);
      navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      await fetch(`${apiBaseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    await loadHomeData(apiBaseUrl);
    navigate(ROUTES.AUTH, { replace: true });
  }

  async function handleTogglePin(repoId: string) {
    const res = await fetch(`${apiBaseUrl}/api/repos/${repoId}/pin`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (!res.ok) return;

    const updatedRepo: RepoSummary = await res.json();
    setHomeData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        repos: prev.repos.map((r) => (r.id === updatedRepo.id ? updatedRepo : r)),
      };
    });
  }

  async function handleCreateRepo(payload: CreateRepoRequest) {
    const res = await fetch(`${apiBaseUrl}/api/repos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    });
    await readJsonSafe<RepoSummary>(res);
    await loadHomeData(apiBaseUrl);
  }

  async function handleUpdateRepo(repoId: string, payload: UpdateRepoRequest) {
    const res = await fetch(`${apiBaseUrl}/api/repos/${repoId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const updatedRepo: RepoSummary = await res.json();
    setHomeData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        repos: prev.repos.map((r) => (r.id === updatedRepo.id ? updatedRepo : r)),
      };
    });
  }

  async function handleDeleteRepo(repoId: string) {
    const res = await fetch(`${apiBaseUrl}/api/repos/${repoId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (!res.ok) return;
    setHomeData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        repos: prev.repos.filter((r) => r.id !== repoId),
      };
    });
  }

  if (!apiReady) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background p-6">
        <p className="text-muted text-sm">Memuat remap...</p>
      </main>
    );
  }

  const authView = (
    <main className="min-h-screen relative flex flex-col items-center justify-center bg-background text-foreground px-4 py-12">
      <div className="absolute top-4 right-4">
        <Button
          variant="secondary"
          size="sm"
          isIconOnly
          aria-label="Ubah tema"
          onPress={toggleTheme}
        >
          {theme === "dark" ? (
            <LuSun className="w-4 h-4 text-amber-400" />
          ) : (
            <LuMoon className="w-4 h-4 text-indigo-500" />
          )}
        </Button>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="w-full max-w-md space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#007AFF] dark:bg-[#0A84FF] text-white flex items-center justify-center shadow-sm">
              <LuMap className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">remap</h1>
            <Chip size="sm" variant="soft" color="accent">
              v{health?.version ?? "0.1.0"}
            </Chip>
          </div>
        </div>

        <Card className="rounded-2xl">
          <Card.Header className="pb-2 flex flex-row items-center justify-between">
            <Card.Title className="text-base">
              {authTab === "login" ? "Masuk" : "Daftar"}
            </Card.Title>
            <Chip size="sm" variant="soft" color="success">
              {health?.mode ?? "web-public"}
            </Chip>
          </Card.Header>

          <Card.Content className="space-y-4">
            <Tabs
              selectedKey={authTab}
              onSelectionChange={(key) => {
                setAuthTab(key as "login" | "register");
                setError(null);
              }}
            >
              <Tabs.ListContainer>
                <Tabs.List aria-label="Pilihan autentikasi" className="w-full">
                  <Tabs.Tab id="login" className="flex-1">
                    Login
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  <Tabs.Tab id="register" className="flex-1">
                    Register
                    <Tabs.Indicator />
                  </Tabs.Tab>
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>

            {error && (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>{error}</Alert.Description>
                </Alert.Content>
              </Alert>
            )}

            <Form onSubmit={handleAuthSubmit} className="space-y-4">
              {authTab === "register" && (
                <TextField
                  isRequired
                  fullWidth
                  value={name}
                  onChange={setName}
                >
                  <Label>Nama</Label>
                  <Input placeholder="Nama lengkap" />
                </TextField>
              )}

              <TextField
                isRequired
                fullWidth
                type="email"
                value={email}
                onChange={setEmail}
              >
                <Label>Email</Label>
                <Input placeholder="nama@email.com" />
              </TextField>

              <TextField
                isRequired
                fullWidth
                type="password"
                value={password}
                onChange={setPassword}
              >
                <Label>Password</Label>
                <Input placeholder="Minimal 6 karakter" />
              </TextField>

              <Button type="submit" fullWidth isPending={submitting}>
                {authTab === "login" ? (
                  <>
                    <LuLogIn className="w-4 h-4" />
                    <span>Masuk</span>
                  </>
                ) : (
                  <>
                    <LuUserPlus className="w-4 h-4" />
                    <span>Daftar</span>
                  </>
                )}
              </Button>
            </Form>
          </Card.Content>
        </Card>
      </motion.div>
    </main>
  );

  return (
    <Routes>
      <Route
        path={ROUTES.AUTH}
        element={user ? <Navigate to={ROUTES.HOME} replace /> : authView}
      />

      <Route
        path={ROUTES.HOME}
        element={
          user ? (
            <AppShell
              user={user}
              health={health}
              apiBaseUrl={apiBaseUrl}
              theme={theme}
              onToggleTheme={toggleTheme}
              onLogout={handleLogout}
            >
              {!homeData ? (
                <p className="text-sm text-muted">Memuat data dashboard...</p>
              ) : (
                <HomePage
                  accountCreatedAt={homeData.account_created_at}
                  repos={homeData.repos}
                  dailyActivity={homeData.daily_activity}
                  history={homeData.history}
                  onTogglePin={handleTogglePin}
                  onOpenRepo={() => navigate(ROUTES.REPOSITORY)}
                />
              )}
            </AppShell>
          ) : (
            <Navigate to={ROUTES.AUTH} replace />
          )
        }
      />

      <Route
        path={ROUTES.REPOSITORY}
        element={
          user ? (
            <AppShell
              user={user}
              health={health}
              apiBaseUrl={apiBaseUrl}
              theme={theme}
              onToggleTheme={toggleTheme}
              onLogout={handleLogout}
            >
              {!homeData ? (
                <p className="text-sm text-muted">Memuat daftar repository...</p>
              ) : (
                <RepositoryPage
                  repos={homeData.repos}
                  onCreateRepo={handleCreateRepo}
                  onUpdateRepo={handleUpdateRepo}
                  onDeleteRepo={handleDeleteRepo}
                  onTogglePin={handleTogglePin}
                />
              )}
            </AppShell>
          ) : (
            <Navigate to={ROUTES.AUTH} replace />
          )
        }
      />

      <Route
        path={ROUTES.REPO_DETAIL}
        element={
          user ? (
            <AppShell
              user={user}
              health={health}
              apiBaseUrl={apiBaseUrl}
              theme={theme}
              onToggleTheme={toggleTheme}
              onLogout={handleLogout}
            >
              <RepoDetailPage apiBaseUrl={apiBaseUrl} authHeaders={authHeaders} />
            </AppShell>
          ) : (
            <Navigate to={ROUTES.AUTH} replace />
          )
        }
      />

      <Route
        path={ROUTES.DOCS}
        element={
          user ? (
            <AppShell
              user={user}
              health={health}
              apiBaseUrl={apiBaseUrl}
              theme={theme}
              onToggleTheme={toggleTheme}
              onLogout={handleLogout}
            >
              <DocsPage />
            </AppShell>
          ) : (
            <Navigate to={ROUTES.AUTH} replace />
          )
        }
      />

      <Route
        path="*"
        element={<Navigate to={user ? ROUTES.HOME : ROUTES.AUTH} replace />}
      />
    </Routes>
  );
}
