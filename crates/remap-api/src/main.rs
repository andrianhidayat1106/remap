use std::{net::SocketAddr, path::PathBuf};

use tokio::net::TcpListener;

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(3000);

    let static_dir = std::env::var("REMAP_STATIC_DIR")
        .map(PathBuf::from)
        .ok()
        .or_else(|| {
            let default_dist = PathBuf::from("apps/web/dist");
            default_dist.exists().then_some(default_dist)
        });

    let app = remap_api::web_router(static_dir, "web-public");
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = TcpListener::bind(addr)
        .await
        .expect("gagal bind ke alamat server");

    println!("remap-api (web-public) berjalan di http://{addr}");

    axum::serve(listener, app)
        .await
        .expect("server Axum berhenti dengan error");
}
