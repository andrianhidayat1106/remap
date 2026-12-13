import { useState } from "react";
import { Button, Card, Chip, Tabs } from "@heroui/react";
import { motion } from "framer-motion";
import {
  LuBookOpen,
  LuCheck,
  LuCopy,
  LuGitBranch,
  LuSparkles,
  LuTerminal,
  LuUpload,
} from "react-icons/lu";

type PromptMode = "roadmap_only" | "full_code_and_roadmap";

const ROADMAP_ONLY_PROMPT = `Tolong buatkan file \`remap-readme.md\` di root proyek ini (tanpa mengubah kode program) agar bisa dibaca oleh aplikasi **remap**.

Aturan format \`remap-readme.md\`:
1. Buat satu blok kode dengan marker \`\`\`remap-roadmap berisi JSON valid.
2. Struktur JSON:
{
  "name": "<nama_proyek>",
  "entry": "<file_entry_point>",
  "nodes": [
    {
      "file": "<path_file_relatif>",
      "functions": [
        {
          "name": "<nama_fungsi>",
          "line": <nomor_baris_definisi>,
          "summary": "<ringkasan singkat peran fungsi>",
          "calls": [
            { "file": "<file_tujuan>", "function": "<fungsi_tujuan>", "line": <baris_tujuan> }
          ]
        }
      ]
    }
  ]
}
3. Pastikan setiap path \`file\`, nama \`function\`, dan nomor \`line\` sesuai dengan kode asli di proyek ini.`;

const FULL_CODE_AND_ROADMAP_PROMPT = `Tolong buatkan dokumentasi kode lengkap untuk aplikasi **remap** pada seluruh proyek ini (Mode Full: Penjelasan Kode + Roadmap):

### Bagian 1 — Tambahkan Komentar Anotasi \`remap\` di Setiap File Kode
Sisipkan komentar edukatif berbahasa Indonesia tanpa mengubah logika program (gunakan prefix komentar sesuai bahasa: \`//\`, \`#\`, atau \`--\`):
- \`:p=<urutan>\` — Tandai urutan alur baca dari entry point (misal \`:p=1\`).
- \`:x=<penjelasan>\` — Jelaskan fungsi atau blok kode secara sederhana untuk pemula.
- \`:w=<alasan>\` — Jelaskan alasan teknis pemilihan pendekatan tertentu.
- \`:c=<konsep>\` — Jelaskan istilah/konsep pemrograman yang dipakai.
- \`:!=<peringatan>\` — Tandai bagian kritis atau potensi jebakan bug.
- Jika memanggil fungsi di file lain, tulis referensi inline dengan \`:f=<path_file> :l=<nomor_baris>\` dan \`:s=<nama_fungsi>\`.

Contoh:
\`\`\`
// :p=1 Pintu masuk aplikasi
// :x= Memanggil :s=Checkout di :f=handlers/checkout.go :l=4 untuk memproses transaksi.
// :!= Pastikan parameter qty lebih dari 0.
\`\`\`

### Bagian 2 — Buat File \`remap-readme.md\` di Root Proyek
Buat file \`remap-readme.md\` berisi blok kode \`\`\`remap-roadmap (JSON valid) yang memetakan seluruh file, fungsi, nomor baris, ringkasan, dan relasi pemanggilan antar-file (\`calls\`).
Format JSON:
\`\`\`remap-roadmap
{
  "name": "<nama_proyek>",
  "entry": "<file_entry_point>",
  "nodes": [
    {
      "file": "<path_file_relatif>",
      "functions": [
        {
          "name": "<nama_fungsi>",
          "line": <nomor_baris>,
          "summary": "<ringkasan singkat>",
          "calls": [
            { "file": "<file_tujuan>", "function": "<fungsi_tujuan>", "line": <baris_tujuan> }
          ]
        }
      ]
    }
  ]
}
\`\`\``;

const TAG_LIST = [
  { tag: ":x=", label: "Penjelasan", color: "accent" as const },
  { tag: ":w=", label: "Alasan", color: "default" as const },
  { tag: ":!=", label: "Penting", color: "warning" as const },
  { tag: ":c=", label: "Konsep", color: "success" as const },
  { tag: ":f=", label: "Link File", color: "accent" as const },
  { tag: ":l=", label: "Baris", color: "default" as const },
  { tag: ":s=", label: "Simbol", color: "default" as const },
  { tag: ":p=", label: "Urutan Alur", color: "accent" as const },
];

export default function DocsPage() {
  const [mode, setMode] = useState<PromptMode>("full_code_and_roadmap");
  const [copied, setCopied] = useState(false);

  const activePrompt =
    mode === "roadmap_only"
      ? ROADMAP_ONLY_PROMPT
      : FULL_CODE_AND_ROADMAP_PROMPT;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activePrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback jika clipboard dibatasi
    }
  }

  return (
    <div className="space-y-6">
      {/* Header 3 Langkah Singkat */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Card className="rounded-2xl h-full">
            <Card.Content className="p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                <LuCopy className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold">1. Salin Prompt</p>
                <p className="text-xs text-muted">
                  Pilih mode Roadmap atau Full
                </p>
              </div>
            </Card.Content>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.05 }}
        >
          <Card className="rounded-2xl h-full">
            <Card.Content className="p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#5856D6]/12 text-[#5856D6] dark:bg-[#5E5CE6]/20 dark:text-[#5E5CE6] flex items-center justify-center shrink-0">
                <LuTerminal className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold">2. Tag Proyek ke AI</p>
                <p className="text-xs text-muted">
                  AI buatkan komentar &amp; remap-readme.md
                </p>
              </div>
            </Card.Content>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.1 }}
        >
          <Card className="rounded-2xl h-full">
            <Card.Content className="p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#34C759]/12 text-[#34C759] dark:bg-[#30D158]/20 dark:text-[#30D158] flex items-center justify-center shrink-0">
                <LuUpload className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold">3. Upload ke Repository</p>
                <p className="text-xs text-muted">
                  Buka Code &amp; Roadmap Graph
                </p>
              </div>
            </Card.Content>
          </Card>
        </motion.div>
      </section>

      {/* Generator AI Prompt (Roadmap Saja vs Full Code + Roadmap) */}
      <Card className="rounded-2xl">
        <Card.Header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF] flex items-center justify-center">
              <LuBookOpen className="w-4 h-4" />
            </div>
            <div>
              <Card.Title className="text-sm font-semibold">
                Script Prompt untuk AI Agent
              </Card.Title>
              <Card.Description className="text-xs">
                Tempelkan ke AI coding assistant lalu tag folder proyekmu.
              </Card.Description>
            </div>
          </div>

          <Tabs
            selectedKey={mode}
            onSelectionChange={(key) => {
              setMode(key as PromptMode);
              setCopied(false);
            }}
          >
            <Tabs.ListContainer>
              <Tabs.List aria-label="Pilih mode dokumentasi AI">
                <Tabs.Tab id="roadmap_only">
                  <span className="inline-flex items-center gap-1.5">
                    <LuGitBranch className="w-3.5 h-3.5" />
                    Roadmap Saja
                  </span>
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id="full_code_and_roadmap">
                  <span className="inline-flex items-center gap-1.5">
                    <LuSparkles className="w-3.5 h-3.5" />
                    Full Code + Roadmap
                  </span>
                  <Tabs.Indicator />
                </Tabs.Tab>
              </Tabs.List>
            </Tabs.ListContainer>
          </Tabs>
        </Card.Header>

        <Card.Content className="p-4 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <Chip
              size="sm"
              variant="soft"
              color={mode === "roadmap_only" ? "success" : "accent"}
            >
              {mode === "roadmap_only"
                ? "Hanya membuat remap-readme.md"
                : "Full komentar di setiap kode + remap-readme.md"}
            </Chip>

            <Button size="sm" variant="primary" onPress={handleCopy}>
              {copied ? (
                <>
                  <LuCheck className="w-3.5 h-3.5" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <LuCopy className="w-3.5 h-3.5" />
                  <span>Salin Prompt</span>
                </>
              )}
            </Button>
          </div>

          <pre className="p-4 rounded-xl bg-[#0d1117] text-[#e6edf3] font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
            {activePrompt}
          </pre>
        </Card.Content>
      </Card>

      {/* Referensi Ringkas Tag */}
      <Card className="rounded-2xl">
        <Card.Header className="pb-2">
          <Card.Title className="text-sm font-semibold">
            Tag Anotasi Komentar
          </Card.Title>
        </Card.Header>
        <Card.Content className="p-4 flex flex-wrap gap-2">
          {TAG_LIST.map((item) => (
            <Chip key={item.tag} size="sm" variant="soft" color={item.color}>
              <code>{item.tag}</code> — {item.label}
            </Chip>
          ))}
        </Card.Content>
      </Card>
    </div>
  );
}
