import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

interface HealthInfo {
  app: string;
  version: string;
  mode: string;
}

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export default function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState<string>("");
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const base = isTauri()
          ? await invoke<string>("get_api_base_url")
          : "";
        setApiBaseUrl(base || window.location.origin);

        const res = await fetch(`${base}/api/health`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data: HealthInfo = await res.json();
        setHealth(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }

    init();
  }, []);

  return (
    <main
      style={{
        fontFamily: "system-ui, -apple-system, sans-serif",
        maxWidth: 720,
        margin: "48px auto",
        padding: "0 24px",
        lineHeight: 1.6,
      }}
    >
      <h1>remap</h1>
      <p>Peta baca kode interaktif untuk para vibe coder.</p>

      <section
        style={{
          marginTop: 24,
          padding: 16,
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          background: "#f9fafb",
        }}
      >
        <h2 style={{ marginTop: 0, fontSize: 16 }}>Status Koneksi API</h2>
        <p>
          <strong>Environment:</strong>{" "}
          {isTauri() ? "Desktop (Tauri + Axum Lokal)" : "Web (Browser + Axum Publik)"}
        </p>
        <p>
          <strong>API Base URL:</strong> <code>{apiBaseUrl || "..."}</code>
        </p>
        {health ? (
          <pre
            style={{
              background: "#111827",
              color: "#f3f4f6",
              padding: 12,
              borderRadius: 6,
              overflowX: "auto",
            }}
          >
            {JSON.stringify(health, null, 2)}
          </pre>
        ) : error ? (
          <p style={{ color: "#dc2626" }}>Gagal terhubung ke API: {error}</p>
        ) : (
          <p>Menghubungkan ke server Axum...</p>
        )}
      </section>
    </main>
  );
}
