use tauri::State;

struct LocalApiUrl(String);

#[tauri::command]
fn get_api_base_url(api_url: State<LocalApiUrl>) -> String {
    api_url.0.clone()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let port = tauri::async_runtime::block_on(remap_api::spawn_local_server())
        .expect("gagal menyalakan server Axum lokal");
    let base_url = format!("http://127.0.0.1:{port}");

    tauri::Builder::default()
        .manage(LocalApiUrl(base_url))
        .invoke_handler(tauri::generate_handler![get_api_base_url])
        .run(tauri::generate_context!())
        .expect("error saat menjalankan aplikasi Tauri");
}
