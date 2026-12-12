import { FormEvent, useEffect, useState } from "react";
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

interface HealthInfo {
  app: string;
  version: string;
  mode: string;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
}

interface AuthResponse {
  token: string;
  user: UserProfile;
}

const TOKEN_STORAGE_KEY = "remap_auth_token";

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export default function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState<string>("");
  const [apiReady, setApiReady] = useState<boolean>(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  }, []);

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

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }

      const authData = data as AuthResponse;
      localStorage.setItem(TOKEN_STORAGE_KEY, authData.token);
      setUser(authData.user);
      setPassword("");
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
  }

  if (!apiReady) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background p-6">
        <p className="text-muted text-sm">Memuat remap...</p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="min-h-screen bg-background px-6 py-12">
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">remap</h1>
              <p className="text-sm text-muted">
                Peta baca kode interaktif untuk para vibe coder.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Chip variant="soft" color="accent">
                {health?.mode ?? (isTauri() ? "desktop-local" : "web-public")}
              </Chip>
              <Button variant="secondary" size="sm" onPress={handleLogout}>
                Keluar
              </Button>
            </div>
          </div>

          <Card>
            <Card.Header>
              <Card.Title>Selamat datang, {user.name}</Card.Title>
              <Card.Description>{user.email}</Card.Description>
            </Card.Header>
            <Card.Content className="space-y-3 text-sm">
              <p>
                Autentikasi berhasil terhubung dengan server Axum (
                <code>{apiBaseUrl || window.location.origin}</code>).
              </p>
              <p className="text-muted">
                Tahap berikutnya: memilih workspace proyek dan membuka{" "}
                <strong>Interactive Code Reader</strong> untuk membaca komentar
                beranotasi (<code>:x=</code>, <code>:f=</code>,{" "}
                <code>:l=</code>).
              </p>
            </Card.Content>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">remap</h1>
            <Chip size="sm" variant="soft" color="accent">
              v{health?.version ?? "0.1.0"}
            </Chip>
          </div>
          <p className="text-sm text-muted">
            Peta baca kode interaktif untuk memahami codebase AI-generated.
          </p>
        </div>

        <Card>
          <Card.Header className="pb-2">
            <Card.Title>
              {authTab === "login" ? "Masuk ke Akun" : "Buat Akun Baru"}
            </Card.Title>
            <Card.Description>
              {health?.mode === "desktop-local"
                ? "Mode Desktop (Axum Lokal)"
                : "Mode Web (Axum Web Server)"}
            </Card.Description>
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

              <Button
                type="submit"
                fullWidth
                isPending={submitting}
              >
                {authTab === "login" ? "Masuk" : "Daftar Sekarang"}
              </Button>
            </Form>
          </Card.Content>
        </Card>
      </div>
    </main>
  );
}
