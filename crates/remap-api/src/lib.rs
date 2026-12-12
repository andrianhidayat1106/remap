use std::{
    collections::{hash_map::DefaultHasher, HashMap},
    hash::{Hash, Hasher},
    net::SocketAddr,
    path::PathBuf,
    sync::Arc,
};

use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use remap_core::{AuthResponse, HealthInfo, LoginRequest, RegisterRequest, UserProfile};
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
    });

    Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/auth/register", post(register_handler))
        .route("/api/auth/login", post(login_handler))
        .route("/api/auth/me", get(me_handler))
        .route("/api/auth/logout", post(logout_handler))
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

async fn logout_handler(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> StatusCode {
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
