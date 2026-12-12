use std::{
    collections::{hash_map::DefaultHasher, HashMap},
    hash::{Hash, Hasher},
    net::SocketAddr,
    path::PathBuf,
    sync::Arc,
};

use axum::{
    extract::{Path, State},
    http::{header, HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use remap_core::{
    AuthResponse, DailyActivityDot, HealthInfo, HomeDashboardResponse, LoginRequest,
    RegisterRequest, RepoHistoryItem, RepoSummary, UserProfile,
};
use serde::Serialize;
use tokio::{net::TcpListener, sync::RwLock};
use tower_http::{
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
};
use uuid::Uuid;

#[derive(Clone)]
pub struct AppState {
    pub mode: String,
    pub auth: Arc<RwLock<AuthStore>>,
    pub repos: Arc<RwLock<Vec<RepoSummary>>>,
    pub daily_activity: Vec<DailyActivityDot>,
    pub history: Vec<RepoHistoryItem>,
}

#[derive(Default)]
pub struct AuthStore {
    users: HashMap<String, StoredUser>,
    sessions: HashMap<String, String>,
}

struct StoredUser {
    id: String,
    name: String,
    email: String,
    password_hash: String,
}

#[derive(Serialize)]
struct ErrorResponse {
    error: String,
}

/// Membangun router API Axum yang dipakai bersama oleh mode Desktop (lokal) dan Web (publik).
pub fn api_router(mode: impl Into<String>) -> Router {
    let state = Arc::new(AppState {
        mode: mode.into(),
        auth: Arc::new(RwLock::new(AuthStore::default())),
        repos: Arc::new(RwLock::new(seed_repos())),
        daily_activity: seed_daily_activity(),
        history: seed_history(),
    });

    Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/auth/register", post(register_handler))
        .route("/api/auth/login", post(login_handler))
        .route("/api/auth/me", get(me_handler))
        .route("/api/auth/logout", post(logout_handler))
        .route("/api/home", get(home_handler))
        .route("/api/repos/{id}/pin", post(toggle_pin_handler))
        .with_state(state)
        .layer(CorsLayer::permissive())
}

/// Membangun router lengkap untuk mode Web Publik (API + static frontend).
pub fn web_router(static_dir: Option<PathBuf>, mode: impl Into<String>) -> Router {
    let router = api_router(mode);

    if let Some(dir) = static_dir {
        let index_file = dir.join("index.html");
        let serve_dir = ServeDir::new(dir).not_found_service(ServeFile::new(index_file));
        router.fallback_service(serve_dir)
    } else {
        router
    }
}

/// Menyalakan server Axum lokal di `127.0.0.1:0` (port acak yang tersedia) untuk aplikasi Desktop (Tauri).
pub async fn spawn_local_server() -> Result<u16, std::io::Error> {
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let addr: SocketAddr = listener.local_addr()?;
    let port = addr.port();
    let app = api_router("desktop-local");

    tokio::spawn(async move {
        if let Err(err) = axum::serve(listener, app).await {
            eprintln!("Local Axum server error: {err}");
        }
    });

    Ok(port)
}

async fn health_handler(State(state): State<Arc<AppState>>) -> Json<HealthInfo> {
    Json(HealthInfo {
        app: "remap",
        version: remap_core::version(),
        mode: state.mode.clone(),
    })
}

async fn home_handler(State(state): State<Arc<AppState>>) -> Json<HomeDashboardResponse> {
    let mut repos = state.repos.read().await.clone();
    repos.sort_by(|a, b| b.pinned.cmp(&a.pinned));

    Json(HomeDashboardResponse {
        repos,
        daily_activity: state.daily_activity.clone(),
        history: state.history.clone(),
    })
}

async fn toggle_pin_handler(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<RepoSummary>, (StatusCode, Json<ErrorResponse>)> {
    let mut repos = state.repos.write().await;
    let Some(repo) = repos.iter_mut().find(|r| r.id == id) else {
        return Err(api_error(
            StatusCode::NOT_FOUND,
            "Repository tidak ditemukan.",
        ));
    };

    repo.pinned = !repo.pinned;
    Ok(Json(repo.clone()))
}

async fn register_handler(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<RegisterRequest>,
) -> Result<(StatusCode, Json<AuthResponse>), (StatusCode, Json<ErrorResponse>)> {
    let name = payload.name.trim().to_string();
    let email = payload.email.trim().to_lowercase();

    if name.is_empty() {
        return Err(api_error(StatusCode::BAD_REQUEST, "Nama tidak boleh kosong."));
    }
    if !email.contains('@') || !email.contains('.') {
        return Err(api_error(StatusCode::BAD_REQUEST, "Format email tidak valid."));
    }
    if payload.password.len() < 6 {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Password minimal 6 karakter.",
        ));
    }

    let mut store = state.auth.write().await;
    if store.users.contains_key(&email) {
        return Err(api_error(
            StatusCode::CONFLICT,
            "Email sudah terdaftar. Silakan login.",
        ));
    }

    let id = Uuid::new_v4().to_string();
    let user = StoredUser {
        id: id.clone(),
        name: name.clone(),
        email: email.clone(),
        password_hash: hash_password(&email, &payload.password),
    };
    store.users.insert(email.clone(), user);

    let token = Uuid::new_v4().to_string();
    store.sessions.insert(token.clone(), email.clone());

    Ok((
        StatusCode::CREATED,
        Json(AuthResponse {
            token,
            user: UserProfile { id, name, email },
        }),
    ))
}

async fn login_handler(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, (StatusCode, Json<ErrorResponse>)> {
    let email = payload.email.trim().to_lowercase();
    let mut store = state.auth.write().await;

    let Some(user) = store.users.get(&email) else {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Email atau password salah.",
        ));
    };

    let expected_hash = hash_password(&email, &payload.password);
    if user.password_hash != expected_hash {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Email atau password salah.",
        ));
    }

    let profile = UserProfile {
        id: user.id.clone(),
        name: user.name.clone(),
        email: user.email.clone(),
    };

    let token = Uuid::new_v4().to_string();
    store.sessions.insert(token.clone(), email);

    Ok(Json(AuthResponse {
        token,
        user: profile,
    }))
}

async fn me_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<UserProfile>, (StatusCode, Json<ErrorResponse>)> {
    let token = extract_bearer_token(&headers)
        .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "Token autentikasi tidak ditemukan."))?;

    let store = state.auth.read().await;
    let Some(email) = store.sessions.get(token) else {
        return Err(api_error(
            StatusCode::UNAUTHORIZED,
            "Sesi tidak valid atau sudah berakhir.",
        ));
    };
    let Some(user) = store.users.get(email) else {
        return Err(api_error(StatusCode::UNAUTHORIZED, "Pengguna tidak ditemukan."));
    };

    Ok(Json(UserProfile {
        id: user.id.clone(),
        name: user.name.clone(),
        email: user.email.clone(),
    }))
}

async fn logout_handler(State(state): State<Arc<AppState>>, headers: HeaderMap) -> StatusCode {
    if let Some(token) = extract_bearer_token(&headers) {
        let mut store = state.auth.write().await;
        store.sessions.remove(token);
    }
    StatusCode::NO_CONTENT
}

fn extract_bearer_token(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(header::AUTHORIZATION)
        .and_then(|val| val.to_str().ok())
        .and_then(|raw| raw.strip_prefix("Bearer "))
        .map(str::trim)
        .filter(|t| !t.is_empty())
}

fn hash_password(email: &str, password: &str) -> String {
    let mut hasher = DefaultHasher::new();
    email.hash(&mut hasher);
    password.hash(&mut hasher);
    format!("{:016x}", hasher.finish())
}

fn api_error(status: StatusCode, message: &str) -> (StatusCode, Json<ErrorResponse>) {
    (
        status,
        Json(ErrorResponse {
            error: message.to_string(),
        }),
    )
}

fn seed_repos() -> Vec<RepoSummary> {
    vec![
        RepoSummary {
            id: "repo-go-kasir".to_string(),
            name: "go-kasir-api".to_string(),
            description: "Backend API kasir sederhana hasil vibe coding dengan Go & SQLite.".to_string(),
            language: "Go".to_string(),
            pinned: true,
            annotations_count: 24,
            files_count: 8,
            latest_explanation: "Handler checkout memvalidasi stok barang di :f=stok.go :l=45 sebelum menyimpan transaksi.".to_string(),
            explanation_updated_at: "Hari ini, 21:30".to_string(),
            uploaded_at: "10 Des 2026".to_string(),
        },
        RepoSummary {
            id: "repo-nextjs-vibe".to_string(),
            name: "nextjs-landing-vibe".to_string(),
            description: "Landing page SaaS dengan animasi dan form waitlist.".to_string(),
            language: "TypeScript".to_string(),
            pinned: true,
            annotations_count: 18,
            files_count: 12,
            latest_explanation: "Komponen HeroSection memakai Server Action untuk menyimpan email waitlist ke Supabase.".to_string(),
            explanation_updated_at: "Kemarin, 19:15".to_string(),
            uploaded_at: "08 Des 2026".to_string(),
        },
        RepoSummary {
            id: "repo-py-ocr".to_string(),
            name: "py-ocr-invoice".to_string(),
            description: "Script Python untuk mengekstrak total tagihan dari foto struk.".to_string(),
            language: "Python".to_string(),
            pinned: false,
            annotations_count: 11,
            files_count: 5,
            latest_explanation: "Pipeline preprocessing mengubah gambar menjadi grayscale sebelum dibaca Tesseract OCR.".to_string(),
            explanation_updated_at: "09 Des 2026".to_string(),
            uploaded_at: "05 Des 2026".to_string(),
        },
        RepoSummary {
            id: "repo-rust-cli".to_string(),
            name: "rust-log-cleaner".to_string(),
            description: "CLI tool kecil untuk membersihkan log server yang sudah kedaluwarsa.".to_string(),
            language: "Rust".to_string(),
            pinned: false,
            annotations_count: 9,
            files_count: 4,
            latest_explanation: "Fungsi walk_logs membaca folder secara rekursif dan menghapus file lebih lama dari 30 hari.".to_string(),
            explanation_updated_at: "06 Des 2026".to_string(),
            uploaded_at: "02 Des 2026".to_string(),
        },
    ]
}

fn seed_daily_activity() -> Vec<DailyActivityDot> {
    vec![
        DailyActivityDot { date: "2026-11-29".into(), label: "29 Nov".into(), explanation_updates: 0, repo_uploads: 0, highlights: vec![] },
        DailyActivityDot { date: "2026-11-30".into(), label: "30 Nov".into(), explanation_updates: 2, repo_uploads: 0, highlights: vec!["Tambah :x= di main.rs".into()] },
        DailyActivityDot { date: "2026-12-01".into(), label: "1 Des".into(), explanation_updates: 1, repo_uploads: 0, highlights: vec!["Update catatan :!= di config.py".into()] },
        DailyActivityDot { date: "2026-12-02".into(), label: "2 Des".into(), explanation_updates: 3, repo_uploads: 1, highlights: vec!["Upload repo rust-log-cleaner".into(), "Tambah 3 anotasi :x= awal".into()] },
        DailyActivityDot { date: "2026-12-03".into(), label: "3 Des".into(), explanation_updates: 0, repo_uploads: 0, highlights: vec![] },
        DailyActivityDot { date: "2026-12-04".into(), label: "4 Des".into(), explanation_updates: 2, repo_uploads: 0, highlights: vec!["Update :f= & :l= di rust-log-cleaner".into()] },
        DailyActivityDot { date: "2026-12-05".into(), label: "5 Des".into(), explanation_updates: 4, repo_uploads: 1, highlights: vec!["Upload repo py-ocr-invoice".into(), "Tambah 4 penjelasan OCR pipeline".into()] },
        DailyActivityDot { date: "2026-12-06".into(), label: "6 Des".into(), explanation_updates: 1, repo_uploads: 0, highlights: vec!["Rapikan :p= learning path rust-log-cleaner".into()] },
        DailyActivityDot { date: "2026-12-07".into(), label: "7 Des".into(), explanation_updates: 0, repo_uploads: 0, highlights: vec![] },
        DailyActivityDot { date: "2026-12-08".into(), label: "8 Des".into(), explanation_updates: 5, repo_uploads: 1, highlights: vec!["Upload repo nextjs-landing-vibe".into(), "Tambah 5 anotasi komponen Hero".into()] },
        DailyActivityDot { date: "2026-12-09".into(), label: "9 Des".into(), explanation_updates: 3, repo_uploads: 0, highlights: vec!["Update penjelasan OCR di py-ocr-invoice".into()] },
        DailyActivityDot { date: "2026-12-10".into(), label: "10 Des".into(), explanation_updates: 6, repo_uploads: 1, highlights: vec!["Upload repo go-kasir-api".into(), "Tambah 6 anotasi alur transaksi".into()] },
        DailyActivityDot { date: "2026-12-11".into(), label: "11 Des".into(), explanation_updates: 4, repo_uploads: 0, highlights: vec!["Update penjelasan Server Action di nextjs-landing-vibe".into()] },
        DailyActivityDot { date: "2026-12-12".into(), label: "12 Des".into(), explanation_updates: 5, repo_uploads: 0, highlights: vec!["Update penjelasan handler checkout di go-kasir-api".into()] },
    ]
}

fn seed_history() -> Vec<RepoHistoryItem> {
    vec![
        RepoHistoryItem {
            id: "hist-1".into(),
            repo_id: "repo-go-kasir".into(),
            repo_name: "go-kasir-api".into(),
            action: "explanation_updated".into(),
            summary: "Memperbarui penjelasan :x= dan referensi :f=stok.go :l=45 pada handler checkout.".into(),
            timestamp: "12 Des 2026, 21:30".into(),
        },
        RepoHistoryItem {
            id: "hist-2".into(),
            repo_id: "repo-nextjs-vibe".into(),
            repo_name: "nextjs-landing-vibe".into(),
            action: "explanation_updated".into(),
            summary: "Menambahkan catatan konsep :c=Server Action pada form waitlist.".into(),
            timestamp: "11 Des 2026, 19:15".into(),
        },
        RepoHistoryItem {
            id: "hist-3".into(),
            repo_id: "repo-go-kasir".into(),
            repo_name: "go-kasir-api".into(),
            action: "repo_uploaded".into(),
            summary: "Repository go-kasir-api berhasil di-upload (8 file, 24 anotasi terdeteksi).".into(),
            timestamp: "10 Des 2026, 14:20".into(),
        },
        RepoHistoryItem {
            id: "hist-4".into(),
            repo_id: "repo-py-ocr".into(),
            repo_name: "py-ocr-invoice".into(),
            action: "explanation_updated".into(),
            summary: "Menambahkan peringatan :!= pada fungsi konversi gambar grayscale.".into(),
            timestamp: "09 Des 2026, 16:05".into(),
        },
        RepoHistoryItem {
            id: "hist-5".into(),
            repo_id: "repo-nextjs-vibe".into(),
            repo_name: "nextjs-landing-vibe".into(),
            action: "repo_uploaded".into(),
            summary: "Repository nextjs-landing-vibe berhasil di-upload (12 file, 18 anotasi terdeteksi).".into(),
            timestamp: "08 Des 2026, 11:40".into(),
        },
    ]
}
