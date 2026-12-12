use std::{net::SocketAddr, path::PathBuf, sync::Arc};

use axum::{extract::State, routing::get, Json, Router};
use remap_core::HealthInfo;
use tokio::net::TcpListener;
use tower_http::{
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
};

#[derive(Clone)]
pub struct AppState {
    pub mode: String,
}

/// Membangun router API Axum yang dipakai bersama oleh mode Desktop (lokal) dan Web (publik).
pub fn api_router(mode: impl Into<String>) -> Router {
    let state = Arc::new(AppState { mode: mode.into() });

    Router::new()
        .route("/api/health", get(health_handler))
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
