# remap

> **Peta baca kode interaktif untuk para *vibe coder* yang ingin benar-benar memahami kode yang mereka bangun.**

![Status](https://img.shields.io/badge/status-concept%20%2F%20early%20design-blue)

---

## Latar Belakang & Masalah

Di era *vibe coding*, banyak orang membangun aplikasi dengan bantuan AI menggunakan pola pikir: **"yang penting aplikasinya jadi dulu, nanti baru dipelajari."**

Masalah muncul ketika aplikasi sudah jadi dan mereka mulai ingin belajar dari kodenya sendiri:
- Membaca *codebase* langsung di editor seperti **VS Code** sering terasa membingungkan dan mengintimidasi.
- Sulit mengetahui **harus mulai membaca dari file dan fungsi yang mana**.
- Harus bolak-balik mencari file, melacak fungsi yang dipanggil di tempat lain, dan menebak tujuan tiap baris kode tanpa konteks yang jelas.
- Komentar kode biasa bersifat pasif dan tidak terhubung antar-file secara interaktif.

---

## Solusi yang Ditawarkan `remap`

**remap** adalah aplikasi web yang mengubah komentar beranotasi khusus di dalam kode sumber menjadi **panduan belajar kode yang interaktif dan mudah dinavigasi**.

Idenya sederhana:
1. Kita mendefinisikan **aturan sintaks komentar (*comment rules*)** yang konsisten dan ringan.
2. **AI coding assistant** (atau developer) menambahkan komentar mengikuti aturan tersebut ke dalam proyek.
3. **remap** membaca kode beserta komentarnya, lalu menampilkannya di halaman web dengan tampilan yang fokus untuk membaca dan belajar.
4. Referensi file, fungsi, dan nomor baris di dalam komentar menjadi **tautan yang bisa diklik**—pengguna cukup klik untuk berpindah halaman ke kode tujuan beserta penjelasannya.

Dengan begitu, proses memahami kode terasa seperti membaca **peta alur cerita**, bukan tersesat di tumpukan file editor.

---

## Alur Kerja (*Workflow*)

```mermaid
flowchart LR
    A[Vibe Coding dengan AI] --> B[AI Menambahkan Komentar<br/>Sesuai Rules remap]
    B --> C[remap Mem-parsing<br/>Kode & Tag Anotasi]
    C --> D[Tampilan Web Interaktif<br/>Penjelasan + Link Antar-File]
    D --> E[Klik Referensi -> Pindah Halaman<br/>Belajar Alur Kode Lebih Mudah]
```

1. **Tulis / Generate Kode** — Bangun aplikasi seperti biasa dengan bantuan AI.
2. **Terapkan Rules Komentar** — Minta AI menambahkan penjelasan menggunakan sintaks komentar `remap`.
3. **Buka di `remap`** — Aplikasi memindai proyek, mendeteksi semua tag komentar, dan memetakan relasi antar-file serta baris kode.
4. **Jelajahi & Pelajari** — Mulai dari titik masuk (*entry point*), baca penjelasan tiap blok, lalu klik tautan file/baris untuk menelusuri alur program langkah demi langkah.

---

## Sintaks Anotasi Komentar (*Comment Rules*)

Setiap tag dirancang menggunakan **huruf atau simbol yang mewakili maksudnya** (misalnya `:f=` untuk *File*, `:l=` untuk *Line*), sehingga mudah diingat oleh manusia maupun AI.

### 1. Tag Penjelasan & Konteks

| Sintaks | Singkatan / Arti | Fungsi | Contoh Penggunaan |
| :--- | :--- | :--- | :--- |
| `:x=` | **eXplain** | Menjelaskan fungsi, peran, atau cara kerja blok kode di bawahnya. | `// :x= Fungsi ini adalah pintu masuk utama aplikasi` |
| `:w=` | **Why** | Menjelaskan *alasan* kenapa pendekatan atau logika ini dipilih. | `// :w= Pakai HashMap supaya pencarian data lebih cepat O(1)` |
| `:!=` | **Warning / Important** | Menandai bagian kritis, potensi bug, atau hal yang tidak boleh sembarangan diubah. | `// :!= Pastikan koneksi database selalu ditutup agar tidak bocor` |
| `:c=` | **Concept** | Menjelaskan istilah atau konsep pemrograman yang dipakai (sangat membantu untuk belajar). | `// :c= Closure: fungsi anonim yang bisa menangkap variabel di luarnya` |

### 2. Tag Navigasi & Referensi (*Clickable Links*)

Tag ini bisa ditulis di dalam teks penjelasan (inline) dan otomatis diubah oleh UI menjadi **tautan yang bisa diklik**:

| Sintaks | Singkatan / Arti | Fungsi | Contoh Penggunaan |
| :--- | :--- | :--- | :--- |
| `:f=` | **File** | Menunjuk ke file terkait untuk berpindah halaman. | `:f=tambah.go` atau `:f=src/auth/login.ts` |
| `:l=` | **Line** | Menunjuk ke nomor baris (atau rentang baris) pada file tujuan. | `:l=203` atau `:l=203-215` |
| `:s=` | **Symbol** | Menunjuk ke nama fungsi, *struct*, *class*, atau variabel tertentu. | `:s=tambah` |
| `:u=` | **URL** | Tautan eksternal ke dokumentasi resmi, artikel, atau referensi belajar. | `:u=https://pkg.go.dev/fmt` |

### 3. Tag Alur & Pengelompokan (*Learning Path*)

| Sintaks | Singkatan / Arti | Fungsi | Contoh Penggunaan |
| :--- | :--- | :--- | :--- |
| `:p=` | **Path / Step** | Menandai urutan alur pembacaan kode agar pengguna tahu harus mulai dari mana. | `// :p=1 Mulai baca proyek dari sini` |
| `:#=` | **Category / Tag** | Mengelompokkan kode berdasarkan topik/modul untuk filter dan pencarian di UI. | `// :#= auth, middleware` |

> **Dukungan Multi-Bahasa:** Pola tag ini tidak terikat satu bahasa pemrograman. Prefix komentar mengikuti bahasa masing-masing (`//` untuk Go/Rust/JS/TS/Java/C++, `#` untuk Python/Bash/YAML, `--` untuk SQL, dll.).

---

## Contoh Penggunaan

### Kode Sumber (`main.go`)

```go
package main

// :p=1 Pintu masuk aplikasi
// :x= Fungsi ini berfungsi sebagai titik awal berjalannya program, ibarat pintu masuk utama.
// :#= entry-point
func main() {
    // :x= Memanggil fungsi :s=tambah di :f=tambah.go pada baris :l=203 untuk menjumlahkan dua angka.
    // :w= Dipisahkan ke file lain agar logika perhitungan rapi dan mudah diuji.
    // :!= Nilai parameter harus bertipe integer.
    tambah(2, 3)
}
```

### Bagaimana `remap` Menampilkannya di Web & Desktop

Ketika file `main.go` dibuka di aplikasi **remap**:

1. **Panel Penjelasan yang Rapi** — Tag `:x=`, `:w=`, dan `:c=` ditampilkan sebagai kartu catatan yang nyaman dibaca (bukan teks komentar redup seperti di IDE).
2. **Peringatan Disorot** — Tag `:!=` diberi penanda warna khusus agar langsung terlihat.
3. **Tautan Interaktif** — Bagian `:f=tambah.go`, `:l=203`, dan `:s=tambah` otomatis digabungkan menjadi tautan yang bisa diklik, misalnya: **[`tambah.go : baris 203 (tambah)`](#)**.
4. **Navigasi Satu Klik** — Saat pengguna mengklik tautan tersebut, `remap` berpindah ke file `tambah.go`, langsung menggulir dan menyorot baris `203`, serta menampilkan penjelasan yang ada di sana.

```text
┌──────────────────────────────────────────────────────────────────────┐
│  main.go                                              [Step 1: Start]│
├──────────────────────────────────────────────────────────────────────┤
│  💡 Penjelasan:                                                      │
│  Fungsi ini berfungsi sebagai titik awal berjalannya program,        │
│  ibarat pintu masuk utama.                                           │
│                                                                      │
│  func main() {                                                       │
│      ┌────────────────────────────────────────────────────────────┐  │
│      │ 💡 Memanggil fungsi tambah di [ 📄 tambah.go : baris 203 ↗ ]│  │
│      │ 🧭 Alasan: Dipisahkan ke file lain agar mudah diuji.       │  │
│      │ ⚠️ Nilai parameter harus bertipe integer.                  │  │
│      └────────────────────────────────────────────────────────────┘  │
│      tambah(2, 3)                                                    │
│  }                                                                   │
└──────────────────────────────────────────────────────────────────────┘
                                   │
                    (klik link tambah.go:203)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│  tambah.go                                               [← Kembali] │
├──────────────────────────────────────────────────────────────────────┤
│  202 │ // :x= Menerima dua angka lalu mengembalikan hasil jumlahnya  │
│  203 │▶ func tambah(a int, b int) int {                              │
│  204 │      return a + b                                             │
│  205 │  }                                                            │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Integrasi dengan AI (*AI Comment Rules*)

Salah satu keunggulan utama `remap` adalah komentar **tidak perlu ditulis manual**. Pengguna cukup memberikan aturan (*rules/prompt*) kepada AI agar otomatis menyisipkan anotasi `remap` pada kode yang sudah jadi maupun yang sedang dibuat.

Contoh instruksi singkat untuk AI:

```text
Tambahkan komentar edukatif ke kode ini menggunakan format remap:
- Gunakan `:x=` untuk menjelaskan tujuan fungsi atau blok kode secara sederhana.
- Gunakan `:w=` untuk menjelaskan alasan teknis pemilihan pendekatan tertentu.
- Gunakan `:c=` jika ada konsep pemrograman penting yang perlu dipahami pemula.
- Gunakan `:!=` untuk peringatan, batasan, atau jebakan umum.
- Jika merujuk ke file/fungsi lain, gunakan `:f=<nama_file>`, `:l=<baris>`, dan `:s=<nama_simbol>`.
- Gunakan `:p=<urutan>` untuk menandai alur pembacaan dari entry point, dan `:#=<topik>` untuk kategori.
```

---

## Fitur Utama yang Direncanakan

- **Parser Anotasi Komentar** — Membaca file kode dan mengekstrak tag (`:x=`, `:w=`, `:!=`, `:c=`, `:f=`, `:l=`, `:s=`, `:u=`, `:p=`, `:#=`) dari berbagai bahasa pemrograman.
- **Interactive Code Reader** — Tampilan web & desktop yang bersih dan nyaman untuk membaca kode beserta penjelasannya tanpa distraksi IDE.
- **Clickable Cross-File Navigation** — Klik referensi `:f=` & `:l=` untuk langsung berpindah halaman dan melompat ke baris target, lengkap dengan tombol riwayat (*Back / Breadcrumb*).
- **Guided Learning Path** — Daftar urutan baca (`:p=`) sehingga pengguna selalu tahu titik awal dan alur utama aplikasi.
- **Highlight & Filter Anotasi** — Menyaring catatan penting (`:!=`), mencari topik (`:#=`), atau melihat daftar konsep (`:c=`).
- **Template Rules untuk AI** — Preset *system prompt* / *rules file* siap pakai untuk berbagai AI coding assistant.

---

## Spesifikasi File `remap-readme.md` (*Code Roadmap*)

Agar tab **Roadmap** di dalam repository dapat diakses, proyek **wajib memiliki file `remap-readme.md`**. Jika file `remap-readme.md` tidak ada, tab Roadmap tidak dapat dibuka.

### Konsep Kerja `remap-readme.md`
1. **Deklarasi File & Fungsi:** Di dalam `remap-readme.md`, pengguna atau AI menuliskan blok kode ```` ```remap-roadmap ```` (berisi JSON) yang mendata file-file utama serta fungsi di dalamnya.
2. **Pemetaan Relasi Lintas File:** Setiap fungsi mencantumkan fungsi lain yang dipanggilnya beserta asal filenya.
3. **Tampilan Graph Interaktif (Kotak + Garis + Zoom):** Di halaman `/repository/:id` → tab **Roadmap**, `remap` menampilkan kotak-kotak file yang saling terhubung dengan garis panah, mendukung **Zoom In / Zoom Out / Pan / Fit View**.
4. **Expand & Klik Langsung ke Kode:** Kotak file dapat dibuka untuk melihat fungsi di dalamnya dan ke mana fungsi tersebut memanggil; klik fungsi/relasi langsung membuka halaman **Code Viewer** pada file & baris tujuan.

Contoh isi `remap-readme.md`:
````markdown
# Roadmap Proyek

```remap-roadmap
{
  "name": "go-kasir-api",
  "entry": "main.go",
  "nodes": [
    {
      "file": "main.go",
      "functions": [
        {
          "name": "main",
          "line": 7,
          "summary": "Titik awal aplikasi kasir",
          "calls": [
            { "file": "handlers/checkout.go", "function": "Checkout", "line": 4 }
          ]
        }
      ]
    },
    {
      "file": "handlers/checkout.go",
      "functions": [
        {
          "name": "Checkout",
          "line": 4,
          "summary": "Validasi stok sebelum transaksi",
          "calls": [
            { "file": "handlers/stok.go", "function": "CekStok", "line": 5 }
          ]
        }
      ]
    }
  ]
}
```
````

---

## Arsitektur & Tech Stack

**remap** dibangun dalam satu monorepo (*Cargo Workspace*) sehingga **1 API (`remap-api`)** dapat berjalan menyatu di **Desktop** maupun **Web**:

- **Core Engine (`crates/remap-core`)** — Rust library untuk pemindaian file dan parsing tag anotasi komentar.
- **API & Web Server (`crates/remap-api`)** — **Axum (Rust)** yang melayani endpoint `/api/...`:
  - **Mode Desktop:** Dinyalakan otomatis secara lokal (`127.0.0.1`) di dalam proses aplikasi Tauri.
  - **Mode Web:** Dijalankan sebagai server publik yang melayani API sekaligus *static files* frontend.
- **Desktop App (`apps/desktop`)** — **Tauri v2** untuk mem-package aplikasi menjadi `.dmg` (macOS) dan `.exe` (Windows).
- **Frontend UI (`apps/web`)** — **React + Vite + TypeScript** yang otomatis menyesuaikan URL API (lokal saat di Tauri, origin web saat di browser).

---

## Cara Menjalankan

### 1. Mode Desktop (Tauri + Axum Lokal)
```bash
npm run dev:desktop
```
Untuk build installer (`.dmg` di macOS / `.exe` di Windows):
```bash
npm run build:desktop
```

### 2. Mode Web (Axum Publik + Frontend)
**Development** (jalankan di 2 terminal):
```bash
npm run dev:api   # Axum API di http://127.0.0.1:3000
npm run dev:web   # Vite dev server di http://localhost:5173
```
**Production** (1 server Axum melayani Web + API di port `3000`):
```bash
npm run build:web && npm run dev:api
```

---

## Target Pengguna

- **Vibe Coders** yang sudah berhasil membuat aplikasi dengan AI dan ingin benar-benar memahami cara kerja kodenya.
- **Pemula & Pelajar** yang masih kesulitan membaca proyek multi-file langsung di VS Code.
- **Developer & Mentor** yang ingin membuat panduan penelusuran kode (*code walkthrough*) interaktif untuk dokumentasi atau pembelajaran tim.

---

## Roadmap Awal

- [x] Perumusan konsep & masalah utama
- [x] Inisialisasi monorepo **Rust (Axum + Tauri v2) + React/Vite**
- [ ] Finalisasi spesifikasi sintaks komentar (`:x=`, `:f=`, `:l=`, `:s=`, `:w=`, `:!=`, `:c=`, `:p=`, dll.)
- [ ] Pembuatan template *AI Rules / Prompt* untuk auto-generate komentar
- [ ] Pembuatan parser komentar & resolver tautan antar-file/baris
- [ ] Pembuatan antarmuka web interaktif (code viewer + panel penjelasan + navigasi klik)
- [ ] Dukungan multi-bahasa pemrograman & fitur *learning path*

---

## Status Proyek

Proyek **remap** saat ini masih berada pada tahap **konsep dan perancangan awal**. Spesifikasi sintaks komentar, arsitektur aplikasi, dan fitur masih terbuka untuk dieksplorasi dan dikembangkan lebih lanjut.
