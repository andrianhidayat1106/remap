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
