use serde::{Deserialize, Serialize};

/// Status kesehatan dasar untuk memverifikasi konektivitas core & API.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthInfo {
    pub app: &'static str,
    pub version: &'static str,
    pub mode: String,
}

/// Profil pengguna yang aman dikirim ke client (tanpa password).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserProfile {
    pub id: String,
    pub name: String,
    pub email: String,
    pub created_at: String,
}

/// Payload request untuk registrasi akun baru.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegisterRequest {
    pub name: String,
    pub email: String,
    pub password: String,
}

/// Payload request untuk login.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

/// Respons sukses setelah login atau register.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthResponse {
    pub token: String,
    pub user: UserProfile,
}

/// Ringkasan repository milik akun pengguna.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoSummary {
    pub id: String,
    pub owner_id: String,
    pub title: String,
    pub name: String,
    pub description: String,
    pub language: String,
    pub pinned: bool,
    pub annotations_count: usize,
    pub files_count: usize,
    pub latest_explanation: String,
    pub explanation_updated_at: String,
    pub uploaded_at: String,
}

/// Input file saat meng-upload folder repository.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoFileInput {
    pub path: String,
    pub content: String,
}

/// Payload untuk membuat repository baru dari folder yang dipilih.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateRepoRequest {
    pub title: String,
    pub name: String,
    pub description: Option<String>,
    pub language: Option<String>,
    pub files: Vec<RepoFileInput>,
}

/// Payload untuk memperbarui metadata repository.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateRepoRequest {
    pub title: Option<String>,
    pub name: Option<String>,
    pub description: Option<String>,
    pub pinned: Option<bool>,
}

/// Node pohon file & folder ala GitHub.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoFileNode {
    pub name: String,
    pub path: String,
    pub kind: String,
    pub children: Vec<RepoFileNode>,
}

/// Respons struktur tree untuk detail repository.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoTreeResponse {
    pub repo: RepoSummary,
    pub tree: Vec<RepoFileNode>,
}

/// Isi file kode yang ditampilkan pada Code Viewer.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoFileContent {
    pub repo_id: String,
    pub path: String,
    pub content: String,
    pub lines_count: usize,
}

/// Titik aktivitas produktivitas harian (update penjelasan & upload repo).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyActivityDot {
    pub date: String,
    pub label: String,
    pub explanation_updates: usize,
    pub repo_uploads: usize,
    pub highlights: Vec<String>,
}

/// Item riwayat aktivitas terbaru dari repository.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoHistoryItem {
    pub id: String,
    pub repo_id: String,
    pub repo_name: String,
    pub action: String,
    pub summary: String,
    pub timestamp: String,
}

/// Payload lengkap untuk halaman Home dashboard.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeDashboardResponse {
    pub account_created_at: String,
    pub repos: Vec<RepoSummary>,
    pub daily_activity: Vec<DailyActivityDot>,
    pub history: Vec<RepoHistoryItem>,
}

/// Representasi anotasi komentar remap (draft awal).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemapAnnotation {
    pub line: usize,
    pub explain: Option<String>,
    pub target_file: Option<String>,
    pub target_line: Option<usize>,
    pub warning: Option<String>,
}

pub fn version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}
