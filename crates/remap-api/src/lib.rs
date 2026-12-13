use std::{
    collections::{hash_map::DefaultHasher, BTreeMap, HashMap},
    hash::{Hash, Hasher},
    net::SocketAddr,
    path::PathBuf,
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};

use axum::{
    extract::{DefaultBodyLimit, Path, Query, State},
    http::{header, HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use remap_core::{
    AuthResponse, CreateRepoRequest, DailyActivityDot, HealthInfo, HomeDashboardResponse,
    LoginRequest, RegisterRequest, RepoFileContent, RepoFileNode, RepoHistoryItem,
    RepoRoadmapResponse, RepoSummary, RepoTreeResponse, UpdateRepoRequest, UserProfile,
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
    pub activity_events: Arc<RwLock<Vec<ActivityEvent>>>,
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
    #[serde(default = "current_unix_days")]
    created_day: i64,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct ActivityEvent {
    pub owner_id: String,
    pub date: String,
    pub kind: String, // "repo_uploaded" | "explanation_updated"
    pub count: usize,
    pub highlight: String,
}

#[derive(Default, Serialize, Deserialize)]
struct PersistedStore {
    auth: AuthStore,
    repos: Vec<RepoSummary>,
    repo_files: HashMap<String, HashMap<String, String>>,
    #[serde(default)]
    activity_events: Vec<ActivityEvent>,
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

fn load_or_empty_store(path: &PathBuf) -> PersistedStore {
    if let Ok(raw) = std::fs::read_to_string(path) {
        if let Ok(parsed) = serde_json::from_str::<PersistedStore>(&raw) {
            return parsed;
        }
    }
    PersistedStore::default()
}

async fn persist_state(state: &AppState) {
    let snapshot = PersistedStore {
        auth: state.auth.read().await.clone(),
        repos: state.repos.read().await.clone(),
        repo_files: state.repo_files.read().await.clone(),
        activity_events: state.activity_events.read().await.clone(),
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
    let initial = load_or_empty_store(&store_path);

    let state = Arc::new(AppState {
        mode: mode.into(),
        store_path,
        auth: Arc::new(RwLock::new(initial.auth)),
        repos: Arc::new(RwLock::new(initial.repos)),
        repo_files: Arc::new(RwLock::new(initial.repo_files)),
        activity_events: Arc::new(RwLock::new(initial.activity_events)),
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
        .route("/api/repos/{id}/roadmap", get(repo_roadmap_handler))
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

async fn require_owner(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<(String, String, i64), (StatusCode, Json<ErrorResponse>)> {
    let token = extract_bearer_token(headers).ok_or_else(|| {
        api_error(
            StatusCode::UNAUTHORIZED,
            "Silakan login terlebih dahulu.",
        )
    })?;

    let store = state.auth.read().await;
    let email = store.sessions.get(token).ok_or_else(|| {
        api_error(
            StatusCode::UNAUTHORIZED,
            "Sesi tidak valid atau sudah berakhir.",
        )
    })?;
    let user = store
        .users
        .get(email)
        .ok_or_else(|| api_error(StatusCode::UNAUTHORIZED, "Pengguna tidak ditemukan."))?;

    Ok((user.id.clone(), user.created_at.clone(), user.created_day))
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
) -> Result<Json<HomeDashboardResponse>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, account_created_at, created_day) = require_owner(&state, &headers).await?;
    let mut repos: Vec<RepoSummary> = state
        .repos
        .read()
        .await
        .iter()
        .filter(|r| r.owner_id == owner_id)
        .cloned()
        .collect();
    repos.sort_by(|a, b| b.pinned.cmp(&a.pinned));

    let events = state.activity_events.read().await;
    let daily_activity = build_yearly_dots(&owner_id, created_day, &events);

    let history: Vec<RepoHistoryItem> = state
        .history
        .read()
        .await
        .iter()
        .filter(|h| h.owner_id == owner_id)
        .cloned()
        .collect();

    Ok(Json(HomeDashboardResponse {
        account_created_at,
        repos,
        daily_activity,
        history,
    }))
}

async fn list_repos_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<RepoSummary>>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
    let mut repos: Vec<RepoSummary> = state
        .repos
        .read()
        .await
        .iter()
        .filter(|r| r.owner_id == owner_id)
        .cloned()
        .collect();
    repos.sort_by(|a, b| b.pinned.cmp(&a.pinned));
    Ok(Json(repos))
}

async fn create_repo_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<CreateRepoRequest>,
) -> Result<(StatusCode, Json<RepoSummary>), (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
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

    let now_label = today_label();
    let today = today_ymd();

    let repo = RepoSummary {
        id: id.clone(),
        owner_id: owner_id.clone(),
        title,
        name: name.clone(),
        description,
        language,
        pinned: false,
        annotations_count,
        files_count,
        latest_explanation: if annotations_count > 0 {
            format!("{annotations_count} anotasi remap terdeteksi dan siap dibaca di Code Viewer.")
        } else {
            "Repository berhasil di-upload. Siap dijelajahi di Code Viewer.".to_string()
        },
        explanation_updated_at: now_label.clone(),
        uploaded_at: now_label.clone(),
    };

    state.repo_files.write().await.insert(id.clone(), file_map);
    state.repos.write().await.insert(0, repo.clone());
    state.history.write().await.insert(
        0,
        RepoHistoryItem {
            id: format!("hist-{}", &Uuid::new_v4().to_string()[..8]),
            owner_id: owner_id.clone(),
            repo_id: id,
            repo_name: name.clone(),
            action: "repo_uploaded".to_string(),
            summary: format!(
                "Repository {name} berhasil di-upload ({files_count} file, {annotations_count} anotasi)."
            ),
            timestamp: now_label,
        },
    );

    {
        let mut events = state.activity_events.write().await;
        events.push(ActivityEvent {
            owner_id: owner_id.clone(),
            date: today.clone(),
            kind: "repo_uploaded".to_string(),
            count: 1,
            highlight: format!("Upload repo {name}"),
        });
        if annotations_count > 0 {
            events.push(ActivityEvent {
                owner_id,
                date: today,
                kind: "explanation_updated".to_string(),
                count: annotations_count,
                highlight: format!("{annotations_count} anotasi di {name}"),
            });
        }
    }

    persist_state(&state).await;

    Ok((StatusCode::CREATED, Json(repo)))
}

async fn update_repo_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<UpdateRepoRequest>,
) -> Result<Json<RepoSummary>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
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
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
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
    state
        .history
        .write()
        .await
        .retain(|h| !(h.repo_id == id && h.owner_id == owner_id));
    persist_state(&state).await;
    Ok(StatusCode::NO_CONTENT)
}

async fn toggle_pin_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<RepoSummary>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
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

async fn repo_roadmap_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<RepoRoadmapResponse>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
    let repo = state
        .repos
        .read()
        .await
        .iter()
        .find(|r| r.id == id && r.owner_id == owner_id)
        .cloned()
        .ok_or_else(|| api_error(StatusCode::NOT_FOUND, "Repository tidak ditemukan."))?;

    let files = state.repo_files.read().await;
    let empty_map = HashMap::new();
    let repo_files = files.get(&id).unwrap_or(&empty_map);
    let roadmap = remap_core::extract_repo_roadmap(&repo.name, repo_files).ok_or_else(|| {
        api_error(
            StatusCode::NOT_FOUND,
            "File remap-readme.md tidak ditemukan atau format remap-roadmap tidak valid.",
        )
    })?;
    Ok(Json(roadmap))
}

async fn repo_tree_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<RepoTreeResponse>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
    let repo = state
        .repos
        .read()
        .await
        .iter()
        .find(|r| r.id == id && r.owner_id == owner_id)
        .cloned()
        .ok_or_else(|| api_error(StatusCode::NOT_FOUND, "Repository tidak ditemukan."))?;

    let files = state.repo_files.read().await;
    let empty_map = HashMap::new();
    let repo_files = files.get(&id).unwrap_or(&empty_map);
    let has_roadmap = remap_core::has_remap_readme(repo_files);
    let paths: Vec<String> = repo_files.keys().cloned().collect();

    let tree = build_file_tree(&paths);
    Ok(Json(RepoTreeResponse {
        repo,
        has_roadmap,
        tree,
    }))
}

async fn repo_file_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(query): Query<FileQuery>,
) -> Result<Json<RepoFileContent>, (StatusCode, Json<ErrorResponse>)> {
    let (owner_id, _, _) = require_owner(&state, &headers).await?;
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
    let created_at = today_label();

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
            created_day: current_unix_days(),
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

fn current_unix_days() -> i64 {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    // Offset +7 jam (WIB) agar tanggal sesuai waktu lokal Indonesia
    (secs + 7 * 3600).div_euclid(86_400)
}

fn civil_from_days(z: i64) -> (i64, u32, u32) {
    // Algoritma Howard Hinnant civil_from_days
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = (if mp < 10 { mp + 3 } else { mp - 9 }) as u32;
    let y = y + if m <= 2 { 1 } else { 0 };
    (y, m, d)
}

fn month_abbr(m: u32) -> &'static str {
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
    ];
    MONTHS.get((m.saturating_sub(1)) as usize).copied().unwrap_or("")
}

fn today_ymd() -> String {
    let (y, m, d) = civil_from_days(current_unix_days());
    format!("{y:04}-{m:02}-{d:02}")
}

fn today_label() -> String {
    let (y, m, d) = civil_from_days(current_unix_days());
    format!("{d} {} {y}", month_abbr(m))
}

fn build_yearly_dots(
    owner_id: &str,
    start_day: i64,
    events: &[ActivityEvent],
) -> Vec<DailyActivityDot> {
    let mut by_date: HashMap<&str, (usize, usize, Vec<String>)> = HashMap::new();
    for ev in events.iter().filter(|e| e.owner_id == owner_id) {
        let entry = by_date.entry(ev.date.as_str()).or_insert((0, 0, Vec::new()));
        if ev.kind == "repo_uploaded" {
            entry.1 += ev.count;
        } else {
            entry.0 += ev.count;
        }
        if !ev.highlight.is_empty() {
            entry.2.push(ev.highlight.clone());
        }
    }

    let end_day = start_day + 364;
    let mut dots = Vec::with_capacity(365);

    for day_num in start_day..=end_day {
        let (y, m, d) = civil_from_days(day_num);
        let date = format!("{y:04}-{m:02}-{d:02}");
        let label = format!("{d} {} {y}", month_abbr(m));
        let (explanation_updates, repo_uploads, highlights) = by_date
            .get(date.as_str())
            .cloned()
            .unwrap_or((0, 0, Vec::new()));

        dots.push(DailyActivityDot {
            date,
            label,
            explanation_updates,
            repo_uploads,
            highlights,
        });
    }

    dots
}
