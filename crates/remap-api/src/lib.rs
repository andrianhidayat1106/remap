use std::{
    collections::{hash_map::DefaultHasher, BTreeMap, HashMap},
    hash::{Hash, Hasher},
    net::SocketAddr,
    path::PathBuf,
    sync::Arc,
};

use axum::{
    extract::{DefaultBodyLimit, Path, Query, State},
    http::{header, HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use remap_core::{
    AuthResponse, CreateRepoRequest, DailyActivityDot, HealthInfo, HomeDashboardResponse,
    LoginRequest, RegisterRequest, RepoFileContent, RepoFileNode, RepoHistoryItem, RepoSummary,
    RepoTreeResponse, UpdateRepoRequest, UserProfile,
};
use serde::{Deserialize, Serialize};
use tokio::{net::TcpListener, sync::RwLock};
use tower_http::{
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
};
use uuid::Uuid;

#[derive(Clone)]
pub struct AppState {
    pub mode: String,
    pub store_path: PathBuf,
    pub auth: Arc<RwLock<AuthStore>>,
    pub repos: Arc<RwLock<Vec<RepoSummary>>>,
    pub repo_files: Arc<RwLock<HashMap<String, HashMap<String, String>>>>,
    pub daily_activity: Vec<DailyActivityDot>,
    pub history: Arc<RwLock<Vec<RepoHistoryItem>>>,
}

#[derive(Default, Clone, Serialize, Deserialize)]
pub struct AuthStore {
    users: HashMap<String, StoredUser>,
    sessions: HashMap<String, String>,
}

#[derive(Clone, Serialize, Deserialize)]
struct StoredUser {
    id: String,
    name: String,
    email: String,
    password_hash: String,
    created_at: String,
}

#[derive(Serialize, Deserialize)]
struct PersistedStore {
    auth: AuthStore,
    repos: Vec<RepoSummary>,
    repo_files: HashMap<String, HashMap<String, String>>,
    history: Vec<RepoHistoryItem>,
}

#[derive(Serialize)]
struct ErrorResponse {
    error: String,
}

#[derive(Deserialize)]
pub struct FileQuery {
    pub path: String,
}

fn default_store_path() -> PathBuf {
    let dir = std::env::var("REMAP_DATA_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from(".remap-data"));
    dir.join("store.json")
}

fn load_or_seed_store(path: &PathBuf) -> PersistedStore {
    if let Ok(raw) = std::fs::read_to_string(path) {
        if let Ok(parsed) = serde_json::from_str::<PersistedStore>(&raw) {
            return parsed;
        }
    }
    PersistedStore {
        auth: AuthStore::default(),
        repos: seed_repos(),
        repo_files: seed_repo_files(),
        history: seed_history(),
    }
}

async fn persist_state(state: &AppState) {
    let snapshot = PersistedStore {
        auth: state.auth.read().await.clone(),
        repos: state.repos.read().await.clone(),
        repo_files: state.repo_files.read().await.clone(),
        history: state.history.read().await.clone(),
    };

    if let Some(parent) = state.store_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(&snapshot) {
        let _ = std::fs::write(&state.store_path, json);
    }
}

/// Membangun router API Axum yang dipakai bersama oleh mode Desktop (lokal) dan Web (publik).
pub fn api_router(mode: impl Into<String>) -> Router {
    let store_path = default_store_path();
    let initial = load_or_seed_store(&store_path);

    let state = Arc::new(AppState {
        mode: mode.into(),
        store_path,
        auth: Arc::new(RwLock::new(initial.auth)),
        repos: Arc::new(RwLock::new(initial.repos)),
        repo_files: Arc::new(RwLock::new(initial.repo_files)),
        daily_activity: seed_daily_activity(),
        history: Arc::new(RwLock::new(initial.history)),
    });

    Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/auth/register", post(register_handler))
        .route("/api/auth/login", post(login_handler))
        .route("/api/auth/me", get(me_handler))
        .route("/api/auth/logout", post(logout_handler))
        .route("/api/home", get(home_handler))
        .route("/api/repos", get(list_repos_handler).post(create_repo_handler))
        .route(
            "/api/repos/{id}",
            axum::routing::patch(update_repo_handler).delete(delete_repo_handler),
        )
        .route("/api/repos/{id}/pin", post(toggle_pin_handler))
        .route("/api/repos/{id}/tree", get(repo_tree_handler))
        .route("/api/repos/{id}/file", get(repo_file_handler))
        .with_state(state)
        .layer(DefaultBodyLimit::max(25 * 1024 * 1024))
        .layer(CorsLayer::permissive())
}

/// Membangun router lengkap untuk mode Web Publik (API + static frontend).
pub fn web_router(static_dir: Option<PathBuf>, mode: impl Into<String>) -> Router {
    let router = api_router(mode);

    if let Some(dir) = static_dir {
        let index_file = dir.join("index.html");
        let serve_dir = ServeDir::new(dir).fallback(ServeFile::new(index_file));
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

async fn resolve_owner_id(state: &AppState, headers: &HeaderMap) -> String {
    if let Some(token) = extract_bearer_token(headers) {
        let store = state.auth.read().await;
        if let Some(email) = store.sessions.get(token) {
            if let Some(user) = store.users.get(email) {
                return user.id.clone();
            }
        }
    }
    "preview".to_string()
}

async fn health_handler(State(state): State<Arc<AppState>>) -> Json<HealthInfo> {
    Json(HealthInfo {
        app: "remap",
        version: remap_core::version(),
        mode: state.mode.clone(),
    })
}

async fn home_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Json<HomeDashboardResponse> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let mut repos: Vec<RepoSummary> = state
        .repos
        .read()
        .await
        .iter()
        .filter(|r| r.owner_id == owner_id)
        .cloned()
        .collect();
    repos.sort_by(|a, b| b.pinned.cmp(&a.pinned));

    let account_created_at = if let Some(token) = extract_bearer_token(&headers) {
        let store = state.auth.read().await;
        store
            .sessions
            .get(token)
            .and_then(|email| store.users.get(email))
            .map(|u| u.created_at.clone())
            .unwrap_or_else(|| "13 Des 2025".to_string())
    } else {
        "13 Des 2025".to_string()
    };

    let history = state.history.read().await.clone();

    Json(HomeDashboardResponse {
        account_created_at,
        repos,
        daily_activity: state.daily_activity.clone(),
        history,
    })
}

async fn list_repos_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Json<Vec<RepoSummary>> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let mut repos: Vec<RepoSummary> = state
        .repos
        .read()
        .await
        .iter()
        .filter(|r| r.owner_id == owner_id)
        .cloned()
        .collect();
    repos.sort_by(|a, b| b.pinned.cmp(&a.pinned));
    Json(repos)
}

async fn create_repo_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<CreateRepoRequest>,
) -> Result<(StatusCode, Json<RepoSummary>), (StatusCode, Json<ErrorResponse>)> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let title = payload.title.trim().to_string();
    let name = payload.name.trim().to_string();

    if title.is_empty() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Judul repository tidak boleh kosong.",
        ));
    }
    if name.is_empty() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Nama repository tidak boleh kosong.",
        ));
    }
    if payload.files.is_empty() {
        return Err(api_error(
            StatusCode::BAD_REQUEST,
            "Pilih folder repository yang berisi minimal 1 file.",
        ));
    }

    let id = format!("repo-{}", &Uuid::new_v4().to_string()[..8]);
    let mut file_map = HashMap::new();
    for f in payload.files {
        let clean_path = f.path.trim_start_matches('/').to_string();
        if !clean_path.is_empty() {
            file_map.insert(clean_path, f.content);
        }
    }

    let files_count = file_map.len();
    let annotations_count: usize = file_map
        .values()
        .map(|c| remap_core::count_remap_annotations(c))
        .sum();
    let language = payload
        .language
        .filter(|l| !l.trim().is_empty())
        .unwrap_or_else(|| detect_primary_language(&file_map));

    let description = payload
        .description
        .filter(|d| !d.trim().is_empty())
        .unwrap_or_else(|| format!("Repository {name} ({files_count} file)."));

    let repo = RepoSummary {
        id: id.clone(),
        owner_id,
        title,
        name: name.clone(),
        description,
        language,
        pinned: false,
        annotations_count,
        files_count,
        latest_explanation: "Repository baru di-upload. Siap dijelajahi di Code Viewer."
            .to_string(),
        explanation_updated_at: "Baru saja".to_string(),
        uploaded_at: "Hari ini".to_string(),
    };

    state.repo_files.write().await.insert(id.clone(), file_map);
    state.repos.write().await.insert(0, repo.clone());
    state.history.write().await.insert(
        0,
        RepoHistoryItem {
            id: format!("hist-{}", &Uuid::new_v4().to_string()[..8]),
            repo_id: id,
            repo_name: name.clone(),
            action: "repo_uploaded".to_string(),
            summary: format!("Repository {name} berhasil di-upload ({files_count} file)."),
            timestamp: "Baru saja".to_string(),
        },
    );

    persist_state(&state).await;

    Ok((StatusCode::CREATED, Json(repo)))
}

async fn update_repo_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<UpdateRepoRequest>,
) -> Result<Json<RepoSummary>, (StatusCode, Json<ErrorResponse>)> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let updated = {
        let mut repos = state.repos.write().await;

        let Some(repo) = repos
            .iter_mut()
            .find(|r| r.id == id && r.owner_id == owner_id)
        else {
            return Err(api_error(
                StatusCode::NOT_FOUND,
                "Repository tidak ditemukan.",
            ));
        };

        if let Some(title) = payload.title {
            let trimmed = title.trim();
            if !trimmed.is_empty() {
                repo.title = trimmed.to_string();
            }
        }
        if let Some(name) = payload.name {
            let trimmed = name.trim();
            if !trimmed.is_empty() {
                repo.name = trimmed.to_string();
            }
        }
        if let Some(description) = payload.description {
            repo.description = description.trim().to_string();
        }
        if let Some(pinned) = payload.pinned {
            repo.pinned = pinned;
        }

        repo.clone()
    };

    persist_state(&state).await;
    Ok(Json(updated))
}

async fn delete_repo_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, (StatusCode, Json<ErrorResponse>)> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    {
        let mut repos = state.repos.write().await;
        let before = repos.len();
        repos.retain(|r| !(r.id == id && r.owner_id == owner_id));
        if repos.len() == before {
            return Err(api_error(
                StatusCode::NOT_FOUND,
                "Repository tidak ditemukan.",
            ));
        }
    }

    state.repo_files.write().await.remove(&id);
    persist_state(&state).await;
    Ok(StatusCode::NO_CONTENT)
}

async fn toggle_pin_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<RepoSummary>, (StatusCode, Json<ErrorResponse>)> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let updated = {
        let mut repos = state.repos.write().await;
        let Some(repo) = repos
            .iter_mut()
            .find(|r| r.id == id && r.owner_id == owner_id)
        else {
            return Err(api_error(
                StatusCode::NOT_FOUND,
                "Repository tidak ditemukan.",
            ));
        };

        repo.pinned = !repo.pinned;
        repo.clone()
    };

    persist_state(&state).await;
    Ok(Json(updated))
}

async fn repo_tree_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<RepoTreeResponse>, (StatusCode, Json<ErrorResponse>)> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let repo = state
        .repos
        .read()
        .await
        .iter()
        .find(|r| r.id == id && r.owner_id == owner_id)
        .cloned()
        .ok_or_else(|| api_error(StatusCode::NOT_FOUND, "Repository tidak ditemukan."))?;

    let files = state.repo_files.read().await;
    let paths: Vec<String> = files
        .get(&id)
        .map(|m| m.keys().cloned().collect())
        .unwrap_or_default();

    let tree = build_file_tree(&paths);
    Ok(Json(RepoTreeResponse { repo, tree }))
}

async fn repo_file_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(query): Query<FileQuery>,
) -> Result<Json<RepoFileContent>, (StatusCode, Json<ErrorResponse>)> {
    let owner_id = resolve_owner_id(&state, &headers).await;
    let exists = state
        .repos
        .read()
        .await
        .iter()
        .any(|r| r.id == id && r.owner_id == owner_id);
    if !exists {
        return Err(api_error(
            StatusCode::NOT_FOUND,
            "Repository tidak ditemukan.",
        ));
    }

    let files = state.repo_files.read().await;
    let content = files
        .get(&id)
        .and_then(|m| m.get(&query.path))
        .cloned()
        .ok_or_else(|| api_error(StatusCode::NOT_FOUND, "File tidak ditemukan."))?;

    let parsed_lines = remap_core::parse_remap_lines(&content);
    let lines_count = parsed_lines.len().max(1);
    Ok(Json(RepoFileContent {
        repo_id: id,
        path: query.path,
        content,
        lines_count,
        parsed_lines,
    }))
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

    let id = Uuid::new_v4().to_string();
    let created_at = "12 Des 2026".to_string();

    let token = {
        let mut store = state.auth.write().await;
        if store.users.contains_key(&email) {
            return Err(api_error(
                StatusCode::CONFLICT,
                "Email sudah terdaftar. Silakan login.",
            ));
        }

        let user = StoredUser {
            id: id.clone(),
            name: name.clone(),
            email: email.clone(),
            password_hash: hash_password(&email, &payload.password),
            created_at: created_at.clone(),
        };
        store.users.insert(email.clone(), user);

        let token = Uuid::new_v4().to_string();
        store.sessions.insert(token.clone(), email.clone());
        token
    };

    persist_state(&state).await;

    Ok((
        StatusCode::CREATED,
        Json(AuthResponse {
            token,
            user: UserProfile {
                id,
                name,
                email,
                created_at,
            },
        }),
    ))
}

async fn login_handler(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, (StatusCode, Json<ErrorResponse>)> {
    let email = payload.email.trim().to_lowercase();
    let (token, profile) = {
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
            created_at: user.created_at.clone(),
        };

        let token = Uuid::new_v4().to_string();
        store.sessions.insert(token.clone(), email);
        (token, profile)
    };

    persist_state(&state).await;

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
        created_at: user.created_at.clone(),
    }))
}

async fn logout_handler(State(state): State<Arc<AppState>>, headers: HeaderMap) -> StatusCode {
    if let Some(token) = extract_bearer_token(&headers) {
        {
            let mut store = state.auth.write().await;
            store.sessions.remove(token);
        }
        persist_state(&state).await;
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

fn detect_primary_language(files: &HashMap<String, String>) -> String {
    for path in files.keys() {
        if path.ends_with(".rs") {
            return "Rust".to_string();
        }
        if path.ends_with(".go") {
            return "Go".to_string();
        }
        if path.ends_with(".ts") || path.ends_with(".tsx") {
            return "TypeScript".to_string();
        }
        if path.ends_with(".py") {
            return "Python".to_string();
        }
        if path.ends_with(".js") || path.ends_with(".jsx") {
            return "JavaScript".to_string();
        }
    }
    "Code".to_string()
}

#[derive(Default)]
struct TreeBuilder {
    children: BTreeMap<String, TreeBuilder>,
    is_file: bool,
    full_path: String,
}

fn build_file_tree(paths: &[String]) -> Vec<RepoFileNode> {
    let mut root = TreeBuilder::default();

    for path in paths {
        let parts: Vec<&str> = path.split('/').filter(|p| !p.is_empty()).collect();
        let mut current = &mut root;
        let mut acc = String::new();

        for (idx, part) in parts.iter().enumerate() {
            if !acc.is_empty() {
                acc.push('/');
            }
            acc.push_str(part);

            current = current.children.entry((*part).to_string()).or_default();
            current.full_path = acc.clone();
            if idx == parts.len() - 1 {
                current.is_file = true;
            }
        }
    }

    convert_tree(&root)
}

fn convert_tree(node: &TreeBuilder) -> Vec<RepoFileNode> {
    let mut folders = Vec::new();
    let mut files = Vec::new();

    for (name, child) in &node.children {
        if child.is_file && child.children.is_empty() {
            files.push(RepoFileNode {
                name: name.clone(),
                path: child.full_path.clone(),
                kind: "file".to_string(),
                children: Vec::new(),
            });
        } else {
            folders.push(RepoFileNode {
                name: name.clone(),
                path: child.full_path.clone(),
                kind: "folder".to_string(),
                children: convert_tree(child),
            });
        }
    }

    folders.extend(files);
    folders
}

fn seed_repos() -> Vec<RepoSummary> {
    vec![
        RepoSummary {
            id: "repo-go-kasir".to_string(),
            owner_id: "preview".to_string(),
            title: "Aplikasi Kasir Go".to_string(),
            name: "go-kasir-api".to_string(),
            description: "Backend API kasir sederhana hasil vibe coding dengan Go & SQLite.".to_string(),
            language: "Go".to_string(),
            pinned: true,
            annotations_count: 24,
            files_count: 4,
            latest_explanation: "Handler checkout memvalidasi stok barang di :f=handlers/stok.go :l=12 sebelum menyimpan transaksi.".to_string(),
            explanation_updated_at: "Hari ini, 21:30".to_string(),
            uploaded_at: "10 Des 2026".to_string(),
        },
        RepoSummary {
            id: "repo-nextjs-vibe".to_string(),
            owner_id: "preview".to_string(),
            title: "Landing Page SaaS".to_string(),
            name: "nextjs-landing-vibe".to_string(),
            description: "Landing page SaaS dengan animasi dan form waitlist.".to_string(),
            language: "TypeScript".to_string(),
            pinned: true,
            annotations_count: 18,
            files_count: 2,
            latest_explanation: "Komponen HeroSection memakai Server Action untuk menyimpan email waitlist ke Supabase.".to_string(),
            explanation_updated_at: "Kemarin, 19:15".to_string(),
            uploaded_at: "08 Des 2026".to_string(),
        },
        RepoSummary {
            id: "repo-py-ocr".to_string(),
            owner_id: "preview".to_string(),
            title: "OCR Pembaca Struk".to_string(),
            name: "py-ocr-invoice".to_string(),
            description: "Script Python untuk mengekstrak total tagihan dari foto struk.".to_string(),
            language: "Python".to_string(),
            pinned: false,
            annotations_count: 11,
            files_count: 2,
            latest_explanation: "Pipeline preprocessing mengubah gambar menjadi grayscale sebelum dibaca Tesseract OCR.".to_string(),
            explanation_updated_at: "09 Des 2026".to_string(),
            uploaded_at: "05 Des 2026".to_string(),
        },
        RepoSummary {
            id: "repo-rust-cli".to_string(),
            owner_id: "preview".to_string(),
            title: "Pembersih Log Server".to_string(),
            name: "rust-log-cleaner".to_string(),
            description: "CLI tool kecil untuk membersihkan log server yang sudah kedaluwarsa.".to_string(),
            language: "Rust".to_string(),
            pinned: false,
            annotations_count: 9,
            files_count: 2,
            latest_explanation: "Fungsi walk_logs membaca folder secara rekursif dan menghapus file lebih lama dari 30 hari.".to_string(),
            explanation_updated_at: "06 Des 2026".to_string(),
            uploaded_at: "02 Des 2026".to_string(),
        },
    ]
}

fn seed_repo_files() -> HashMap<String, HashMap<String, String>> {
    let mut all = HashMap::new();

    all.insert(
        "repo-go-kasir".to_string(),
        HashMap::from([
            (
                "main.go".to_string(),
                "package main\n\nimport \"fmt\"\n\n// :p=1 Pintu masuk utama aplikasi kasir\n// :x= Menjalankan server HTTP dan mendaftarkan route checkout\nfunc main() {\n\tfmt.Println(\"Server kasir berjalan di :8080\")\n\tCheckout(\"SKU-01\", 2)\n}\n".to_string(),
            ),
            (
                "handlers/checkout.go".to_string(),
                "package main\n\n// :x= Memvalidasi stok terlebih dahulu di :f=handlers/stok.go :l=6\nfunc Checkout(sku string, qty int) bool {\n\tif !CekStok(sku, qty) {\n\t\treturn false\n\t}\n\treturn true\n}\n".to_string(),
            ),
            (
                "handlers/stok.go".to_string(),
                "package main\n\n// :x= Mengecek ketersediaan stok barang sebelum transaksi\n// :!= Jangan ubah batas minimum stok tanpa izin gudang\nfunc CekStok(sku string, qty int) bool {\n\tstokTersedia := 10\n\treturn qty > 0 && qty <= stokTersedia\n}\n".to_string(),
            ),
            (
                "README.md".to_string(),
                "# go-kasir-api\n\nBackend kasir sederhana hasil vibe coding.\n".to_string(),
            ),
        ]),
    );

    all.insert(
        "repo-nextjs-vibe".to_string(),
        HashMap::from([
            (
                "src/app/page.tsx".to_string(),
                "import HeroSection from '../components/HeroSection';\n\nexport default function Page() {\n  return <HeroSection />;\n}\n".to_string(),
            ),
            (
                "src/components/HeroSection.tsx".to_string(),
                "export default function HeroSection() {\n  return <section><h1>SaaS Vibe</h1></section>;\n}\n".to_string(),
            ),
        ]),
    );

    all.insert(
        "repo-py-ocr".to_string(),
        HashMap::from([
            (
                "main.py".to_string(),
                "from ocr.pipeline import extract_total\n\nif __name__ == '__main__':\n    print(extract_total('struk.jpg'))\n".to_string(),
            ),
            (
                "ocr/pipeline.py".to_string(),
                "def extract_total(image_path: str) -> float:\n    # :x= Mengubah gambar menjadi grayscale sebelum dibaca OCR\n    return 125000.0\n".to_string(),
            ),
        ]),
    );

    all.insert(
        "repo-rust-cli".to_string(),
        HashMap::from([
            (
                "src/main.rs".to_string(),
                "fn main() {\n    println!(\"Membersihkan log lebih dari 30 hari...\");\n}\n".to_string(),
            ),
            (
                "Cargo.toml".to_string(),
                "[package]\nname = \"rust-log-cleaner\"\nversion = \"0.1.0\"\nedition = \"2021\"\n".to_string(),
            ),
        ]),
    );

    all
}

fn seed_daily_activity() -> Vec<DailyActivityDot> {
    // 365 hari (13 Des 2025 -> 12 Des 2026) sejak akun dibuat
    const MONTHS: [(&str, usize, usize); 13] = [
        ("Des", 2025, 31),
        ("Jan", 2026, 31),
        ("Feb", 2026, 28),
        ("Mar", 2026, 31),
        ("Apr", 2026, 30),
        ("Mei", 2026, 31),
        ("Jun", 2026, 30),
        ("Jul", 2026, 31),
        ("Agu", 2026, 31),
        ("Sep", 2026, 30),
        ("Okt", 2026, 31),
        ("Nov", 2026, 30),
        ("Des", 2026, 12),
    ];
    const MONTH_NUMS: [usize; 13] = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

    let mut days = Vec::with_capacity(365);
    let mut day_index: usize = 0;

    for (idx, &(month_label, year, max_day)) in MONTHS.iter().enumerate() {
        let start_day = if idx == 0 { 13 } else { 1 };
        let month_num = MONTH_NUMS[idx];

        for day in start_day..=max_day {
            let date = format!("{year:04}-{month_num:02}-{day:02}");
            let label = format!("{day} {month_label} {year}");

            let (explanation_updates, repo_uploads, highlights) = match date.as_str() {
                "2026-12-02" => (
                    3,
                    1,
                    vec![
                        "Upload repo rust-log-cleaner".into(),
                        "Tambah 3 anotasi :x= awal".into(),
                    ],
                ),
                "2026-12-05" => (
                    4,
                    1,
                    vec![
                        "Upload repo py-ocr-invoice".into(),
                        "Tambah 4 penjelasan OCR pipeline".into(),
                    ],
                ),
                "2026-12-08" => (
                    5,
                    1,
                    vec![
                        "Upload repo nextjs-landing-vibe".into(),
                        "Tambah 5 anotasi komponen Hero".into(),
                    ],
                ),
                "2026-12-10" => (
                    6,
                    1,
                    vec![
                        "Upload repo go-kasir-api".into(),
                        "Tambah 6 anotasi alur transaksi".into(),
                    ],
                ),
                "2026-12-11" => (
                    4,
                    0,
                    vec!["Update penjelasan Server Action di nextjs-landing-vibe".into()],
                ),
                "2026-12-12" => (
                    5,
                    0,
                    vec!["Update penjelasan handler checkout di go-kasir-api".into()],
                ),
                _ => {
                    // Pola aktivitas realistis sepanjang 1 tahun
                    let updates = if day_index % 17 == 0 {
                        4
                    } else if day_index % 9 == 0 {
                        2
                    } else if day_index % 5 == 0 {
                        1
                    } else {
                        0
                    };
                    let uploads = if day_index % 45 == 0 && day_index > 0 { 1 } else { 0 };
                    let mut hl = Vec::new();
                    if uploads > 0 {
                        hl.push("Upload repository proyek baru".into());
                    }
                    if updates > 0 {
                        hl.push(format!("Update {updates} penjelasan kode (:x= / :!=)"));
                    }
                    (updates, uploads, hl)
                }
            };

            days.push(DailyActivityDot {
                date,
                label,
                explanation_updates,
                repo_uploads,
                highlights,
            });
            day_index += 1;
        }
    }

    days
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
            summary: "Repository go-kasir-api berhasil di-upload (4 file, 24 anotasi terdeteksi).".into(),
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
            summary: "Repository nextjs-landing-vibe berhasil di-upload (2 file, 18 anotasi terdeteksi).".into(),
            timestamp: "08 Des 2026, 11:40".into(),
        },
    ]
}
