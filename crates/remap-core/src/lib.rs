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
    pub parsed_lines: Vec<ParsedCodeLine>,
}

/// Segmen di dalam teks anotasi komentar remap.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ParsedSegment {
    pub kind: String,
    pub text: String,
    pub file: Option<String>,
    pub line: Option<usize>,
}

/// Tag anotasi remap yang terdeteksi pada satu baris komentar.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ParsedAnnotationTag {
    pub tag: String,
    pub label: String,
    pub segments: Vec<ParsedSegment>,
}

/// Satu baris kode beserta hasil parsing anotasi remap (jika ada).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ParsedCodeLine {
    pub line_number: usize,
    pub raw: String,
    pub annotation: Option<ParsedAnnotationTag>,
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
    pub owner_id: String,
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

/// Relasi pemanggilan fungsi lintas file pada `remap-roadmap`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RoadmapCall {
    pub file: String,
    pub function: String,
    #[serde(default)]
    pub line: Option<usize>,
}

/// Definisi fungsi di dalam suatu file pada `remap-roadmap`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RoadmapFunction {
    pub name: String,
    #[serde(default)]
    pub line: Option<usize>,
    #[serde(default)]
    pub summary: Option<String>,
    #[serde(default)]
    pub calls: Vec<RoadmapCall>,
}

/// Node file beserta fungsi-fungsi di dalamnya pada `remap-roadmap`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RoadmapFileNode {
    pub file: String,
    #[serde(default)]
    pub functions: Vec<RoadmapFunction>,
}

/// Format file `remap-roadmap.json` / `.remap-roadmap`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoadmapManifest {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub entry: Option<String>,
    #[serde(default)]
    pub nodes: Vec<RoadmapFileNode>,
}

/// Respons endpoint `GET /api/repos/{id}/roadmap`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoRoadmapResponse {
    pub source: String,
    pub name: String,
    pub entry: Option<String>,
    pub nodes: Vec<RoadmapFileNode>,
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

/// Mem-parsing seluruh baris file kode untuk mendeteksi anotasi format README.md
/// (`:x=`, `:w=`, `:!=`, `:c=`, `:p=`, `:#=`, `:f=`, `:l=`, `:s=`, `:u=`).
pub fn parse_remap_lines(content: &str) -> Vec<ParsedCodeLine> {
    content
        .lines()
        .enumerate()
        .map(|(idx, raw)| ParsedCodeLine {
            line_number: idx + 1,
            raw: raw.to_string(),
            annotation: parse_single_comment_line(raw),
        })
        .collect()
}

/// Menghitung jumlah baris beranotasi remap dalam satu file.
pub fn count_remap_annotations(content: &str) -> usize {
    parse_remap_lines(content)
        .into_iter()
        .filter(|l| l.annotation.is_some())
        .count()
}

fn parse_single_comment_line(raw: &str) -> Option<ParsedAnnotationTag> {
    let trimmed = raw.trim();
    let comment_body = trimmed
        .strip_prefix("//")
        .or_else(|| trimmed.strip_prefix('#'))
        .or_else(|| trimmed.strip_prefix("--"))
        .map(str::trim)?;

    const PRIMARY_TAGS: [(&str, &str, &str); 6] = [
        (":x=", "explain", "Penjelasan"),
        (":w=", "why", "Alasan"),
        (":!=", "warning", "Penting"),
        (":c=", "concept", "Konsep"),
        (":p=", "path", "Alur"),
        (":#=", "category", "Kategori"),
    ];

    for (prefix, tag, label) in PRIMARY_TAGS {
        if let Some(idx) = comment_body.find(prefix) {
            let body = comment_body[idx + prefix.len()..].trim();
            return Some(ParsedAnnotationTag {
                tag: tag.to_string(),
                label: label.to_string(),
                segments: parse_inline_segments(body),
            });
        }
    }

    // Jika komentar hanya berisi referensi inline (:f=, :l=, :s=, :u=) tanpa tag utama
    if comment_body.contains(":f=") || comment_body.contains(":u=") {
        return Some(ParsedAnnotationTag {
            tag: "explain".to_string(),
            label: "Referensi".to_string(),
            segments: parse_inline_segments(comment_body),
        });
    }

    None
}

fn parse_inline_segments(body: &str) -> Vec<ParsedSegment> {
    let mut segments: Vec<ParsedSegment> = Vec::new();
    let tokens: Vec<&str> = body.split_whitespace().collect();
    let mut text_buf: Vec<String> = Vec::new();
    let mut i = 0;

    let flush_text = |buf: &mut Vec<String>, out: &mut Vec<ParsedSegment>| {
        if !buf.is_empty() {
            out.push(ParsedSegment {
                kind: "text".to_string(),
                text: buf.join(" "),
                file: None,
                line: None,
            });
            buf.clear();
        }
    };

    while i < tokens.len() {
        let tok = tokens[i];
        if let Some(raw_file) = tok.strip_prefix(":f=") {
            flush_text(&mut text_buf, &mut segments);
            let file = trim_trailing_punct(raw_file).to_string();
            let mut target_line: Option<usize> = None;

            // Cek jika token berikutnya (atau setelah kata penghubung seperti "baris" / "pada") adalah :l=<num>
            if i + 1 < tokens.len() {
                if let Some(l_val) = parse_line_token(tokens[i + 1]) {
                    target_line = Some(l_val);
                    i += 1;
                }
            }

            let display = match target_line {
                Some(line) => format!("{file}:{line}"),
                None => file.clone(),
            };
            segments.push(ParsedSegment {
                kind: "file_link".to_string(),
                text: display,
                file: Some(file),
                line: target_line,
            });
        } else if let Some(l_val) = parse_line_token(tok) {
            // Pasangkan dengan file_link sebelumnya jika belum punya nomor baris
            if let Some(last_link) = segments
                .iter_mut()
                .rev()
                .find(|s| s.kind == "file_link" && s.line.is_none())
            {
                last_link.line = Some(l_val);
                if let Some(f) = &last_link.file {
                    last_link.text = format!("{f}:{l_val}");
                }
            } else {
                text_buf.push(format!("baris {l_val}"));
            }
        } else if let Some(raw_sym) = tok.strip_prefix(":s=") {
            flush_text(&mut text_buf, &mut segments);
            segments.push(ParsedSegment {
                kind: "symbol".to_string(),
                text: trim_trailing_punct(raw_sym).to_string(),
                file: None,
                line: None,
            });
        } else if let Some(raw_url) = tok.strip_prefix(":u=") {
            flush_text(&mut text_buf, &mut segments);
            segments.push(ParsedSegment {
                kind: "url".to_string(),
                text: trim_trailing_punct(raw_url).to_string(),
                file: None,
                line: None,
            });
        } else {
            text_buf.push(tok.to_string());
        }
        i += 1;
    }

    flush_text(&mut text_buf, &mut segments);
    segments
}

fn parse_line_token(tok: &str) -> Option<usize> {
    let raw = tok.strip_prefix(":l=")?;
    let clean = trim_trailing_punct(raw);
    let first_num = clean.split('-').next()?;
    first_num.parse::<usize>().ok()
}

fn trim_trailing_punct(s: &str) -> &str {
    s.trim_end_matches(|c: char| matches!(c, ',' | '.' | ';' | ')' | ']'))
}

/// Membaca `remap-roadmap.json` / `.remap-roadmap` jika ada, atau memetakan
/// fungsi & relasi lintas file secara otomatis dari kode sumber repository.
pub fn extract_repo_roadmap(
    repo_name: &str,
    files: &std::collections::HashMap<String, String>,
) -> RepoRoadmapResponse {
    let manifest_entry = files.iter().find(|(path, _)| {
        let lower = path.to_lowercase();
        lower == "remap-roadmap.json"
            || lower == ".remap-roadmap"
            || lower.ends_with("/remap-roadmap.json")
            || lower.ends_with("/.remap-roadmap")
    });

    if let Some((_, raw)) = manifest_entry {
        if let Ok(manifest) = serde_json::from_str::<RoadmapManifest>(raw) {
            return RepoRoadmapResponse {
                source: "file".to_string(),
                name: manifest.name.unwrap_or_else(|| repo_name.to_string()),
                entry: manifest.entry,
                nodes: manifest.nodes,
            };
        }
    }

    build_auto_roadmap(repo_name, files)
}

fn build_auto_roadmap(
    repo_name: &str,
    files: &std::collections::HashMap<String, String>,
) -> RepoRoadmapResponse {
    let mut sorted_paths: Vec<&String> = files.keys().collect();
    sorted_paths.sort();

    // Kumpulkan semua definisi fungsi dari seluruh file terlebih dahulu
    let mut fn_locations: Vec<(String, String, usize)> = Vec::new();
    let mut file_defs: Vec<(String, Vec<RoadmapFunction>)> = Vec::new();

    for path in &sorted_paths {
        let Some(content) = files.get(*path) else {
            continue;
        };
        let parsed = parse_remap_lines(content);
        let mut defs = Vec::new();

        for (idx, line) in parsed.iter().enumerate() {
            if let Some(fn_name) = extract_function_name(&line.raw) {
                let mut summary = None;
                let mut calls = Vec::new();

                // Cek hingga 3 baris komentar di atas definisi fungsi
                for back in 1..=3 {
                    if idx < back {
                        break;
                    }
                    if let Some(ann) = &parsed[idx - back].annotation {
                        if summary.is_none() && (ann.tag == "explain" || ann.tag == "path") {
                            let text: String = ann
                                .segments
                                .iter()
                                .map(|s| s.text.as_str())
                                .collect::<Vec<_>>()
                                .join(" ");
                            if !text.is_empty() {
                                summary = Some(text);
                            }
                        }
                        for seg in &ann.segments {
                            if seg.kind == "file_link" {
                                if let Some(target_file) = &seg.file {
                                    calls.push(RoadmapCall {
                                        file: target_file.clone(),
                                        function: target_file
                                            .split('/')
                                            .next_back()
                                            .unwrap_or(target_file)
                                            .to_string(),
                                        line: seg.line,
                                    });
                                }
                            }
                        }
                    }
                }

                fn_locations.push(((*path).clone(), fn_name.clone(), line.line_number));
                defs.push(RoadmapFunction {
                    name: fn_name,
                    line: Some(line.line_number),
                    summary,
                    calls,
                });
            }
        }

        if !defs.is_empty() {
            file_defs.push(((*path).clone(), defs));
        }
    }

    // Lengkapi relasi pemanggilan fungsi lintas file berdasarkan isi file
    for (path, defs) in &mut file_defs {
        let Some(content) = files.get(path) else {
            continue;
        };
        for func in defs.iter_mut() {
            for (target_file, target_fn, target_line) in &fn_locations {
                if target_file == path || target_fn == &func.name || target_fn == "main" {
                    continue;
                }
                let call_pattern = format!("{target_fn}(");
                if content.contains(&call_pattern)
                    && !func
                        .calls
                        .iter()
                        .any(|c| c.file == *target_file && c.function == *target_fn)
                {
                    func.calls.push(RoadmapCall {
                        file: target_file.clone(),
                        function: target_fn.clone(),
                        line: Some(*target_line),
                    });
                }
            }
        }
    }

    let entry = file_defs
        .iter()
        .find(|(p, _)| {
            let l = p.to_lowercase();
            l.ends_with("main.go")
                || l.ends_with("main.rs")
                || l.ends_with("main.py")
                || l.ends_with("app.tsx")
                || l.ends_with("index.ts")
        })
        .or_else(|| file_defs.first())
        .map(|(p, _)| p.clone());

    let nodes = file_defs
        .into_iter()
        .map(|(file, functions)| RoadmapFileNode { file, functions })
        .collect();

    RepoRoadmapResponse {
        source: "auto".to_string(),
        name: repo_name.to_string(),
        entry,
        nodes,
    }
}

fn extract_function_name(raw_line: &str) -> Option<String> {
    let trimmed = raw_line.trim();
    if trimmed.starts_with("//") || trimmed.starts_with('#') || trimmed.starts_with("/*") {
        return None;
    }

    const PREFIXES: [&str; 9] = [
        "export default async function ",
        "export default function ",
        "export async function ",
        "export function ",
        "async function ",
        "function ",
        "pub async fn ",
        "pub fn ",
        "fn ",
    ];

    for prefix in PREFIXES {
        if let Some(rest) = trimmed.strip_prefix(prefix) {
            return take_ident(rest);
        }
    }

    if let Some(rest) = trimmed.strip_prefix("func ") {
        // Go: `func Name(...)` atau `func (r *Type) Name(...)`
        let rest = rest.trim_start();
        if rest.starts_with('(') {
            if let Some(close_idx) = rest.find(')') {
                return take_ident(&rest[close_idx + 1..]);
            }
        }
        return take_ident(rest);
    }

    if let Some(rest) = trimmed.strip_prefix("def ") {
        return take_ident(rest);
    }
    if let Some(rest) = trimmed.strip_prefix("async def ") {
        return take_ident(rest);
    }

    None
}

fn take_ident(input: &str) -> Option<String> {
    let ident: String = input
        .trim_start()
        .chars()
        .take_while(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    if ident.is_empty() {
        None
    } else {
        Some(ident)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    #[test]
    fn parses_readme_tags_and_file_links() {
        let code = r#"
// :p=1 Pintu masuk aplikasi
// :x= Memanggil fungsi :s=tambah di :f=handlers/stok.go :l=12 untuk validasi.
// :!= Jangan ubah batas stok.
func main() {}
"#;
        let parsed = parse_remap_lines(code);
        let annotated: Vec<_> = parsed.iter().filter_map(|l| l.annotation.as_ref()).collect();
        assert_eq!(annotated.len(), 3);
        assert_eq!(annotated[0].tag, "path");
        assert_eq!(annotated[1].tag, "explain");
        assert!(annotated[1]
            .segments
            .iter()
            .any(|s| s.kind == "file_link" && s.file.as_deref() == Some("handlers/stok.go") && s.line == Some(12)));
        assert!(annotated[1]
            .segments
            .iter()
            .any(|s| s.kind == "symbol" && s.text == "tambah"));
        assert_eq!(annotated[2].tag, "warning");
    }

    #[test]
    fn parses_remap_roadmap_manifest_and_auto_fallback() {
        let mut files = HashMap::new();
        files.insert(
            "remap-roadmap.json".to_string(),
            r#"{
              "name": "kasir",
              "entry": "main.go",
              "nodes": [
                {
                  "file": "main.go",
                  "functions": [
                    {
                      "name": "main",
                      "line": 5,
                      "summary": "Entry point",
                      "calls": [{ "file": "stok.go", "function": "CekStok", "line": 3 }]
                    }
                  ]
                }
              ]
            }"#
            .to_string(),
        );

        let from_file = extract_repo_roadmap("kasir", &files);
        assert_eq!(from_file.source, "file");
        assert_eq!(from_file.entry.as_deref(), Some("main.go"));
        assert_eq!(from_file.nodes[0].functions[0].calls[0].function, "CekStok");

        let mut auto_files = HashMap::new();
        auto_files.insert(
            "main.go".to_string(),
            "// :x= Titik awal\nfunc main() {\n\tCekStok()\n}\n".to_string(),
        );
        auto_files.insert(
            "stok.go".to_string(),
            "func CekStok() bool {\n\treturn true\n}\n".to_string(),
        );
        let auto = extract_repo_roadmap("kasir", &auto_files);
        assert_eq!(auto.source, "auto");
        let main_node = auto.nodes.iter().find(|n| n.file == "main.go").unwrap();
        assert!(main_node.functions[0]
            .calls
            .iter()
            .any(|c| c.file == "stok.go" && c.function == "CekStok"));
    }
}
