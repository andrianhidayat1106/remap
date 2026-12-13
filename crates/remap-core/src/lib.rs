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
    pub has_roadmap: bool,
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

/// Memeriksa apakah repository memiliki file `remap-readme.md` yang valid.
pub fn has_remap_readme(files: &std::collections::HashMap<String, String>) -> bool {
    find_remap_readme(files).is_some()
}

fn find_remap_readme<'a>(
    files: &'a std::collections::HashMap<String, String>,
) -> Option<(&'a str, &'a String)> {
    const NAMES: [&str; 3] = ["remap-readme.md", "remap-roadmap.md", "remap-roadmap.json"];
    for target in NAMES {
        if let Some((path, content)) = files.iter().find(|(path, _)| {
            let lower = path.to_lowercase();
            lower == target || lower.ends_with(&format!("/{target}"))
        }) {
            return Some((path.as_str(), content));
        }
    }
    None
}

/// Mengekstrak blok JSON `remap-roadmap` dari `remap-readme.md` / `remap-roadmap.md` / `remap-roadmap.json`.
/// Mengembalikan `None` jika file roadmap tidak ada atau tidak valid.
pub fn extract_repo_roadmap(
    repo_name: &str,
    files: &std::collections::HashMap<String, String>,
) -> Option<RepoRoadmapResponse> {
    let (path, raw) = find_remap_readme(files)?;
    let json_str = extract_roadmap_json_block(raw).unwrap_or(raw.as_str());
    let manifest = serde_json::from_str::<RoadmapManifest>(json_str).ok()?;

    Some(RepoRoadmapResponse {
        source: path.to_string(),
        name: manifest.name.unwrap_or_else(|| repo_name.to_string()),
        entry: manifest.entry,
        nodes: manifest.nodes,
    })
}

fn extract_roadmap_json_block(markdown: &str) -> Option<&str> {
    for marker in ["```remap-roadmap", "```json"] {
        if let Some(start) = markdown.find(marker) {
            let after_marker = &markdown[start + marker.len()..];
            let body_start = after_marker.find('\n').map(|i| i + 1).unwrap_or(0);
            let body = &after_marker[body_start..];
            if let Some(end) = body.find("```") {
                return Some(body[..end].trim());
            }
        }
    }
    None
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
    fn requires_remap_readme_and_parses_roadmap_block() {
        let mut files_without = HashMap::new();
        files_without.insert("main.go".to_string(), "func main() {}".to_string());
        assert!(!has_remap_readme(&files_without));
        assert!(extract_repo_roadmap("kasir", &files_without).is_none());

        let mut files_with = HashMap::new();
        files_with.insert(
            "remap-readme.md".to_string(),
            r#"# Roadmap Kasir

```remap-roadmap
{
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
}
```
"#
            .to_string(),
        );

        assert!(has_remap_readme(&files_with));
        let roadmap = extract_repo_roadmap("kasir", &files_with).unwrap();
        assert_eq!(roadmap.source, "remap-readme.md");
        assert_eq!(roadmap.entry.as_deref(), Some("main.go"));
        assert_eq!(roadmap.nodes[0].functions[0].calls[0].function, "CekStok");

        let mut files_roadmap_md = HashMap::new();
        files_roadmap_md.insert(
            "remap-roadmap.md".to_string(),
            files_with["remap-readme.md"].clone(),
        );
        assert!(has_remap_readme(&files_roadmap_md));
        let roadmap2 = extract_repo_roadmap("kasir", &files_roadmap_md).unwrap();
        assert_eq!(roadmap2.source, "remap-roadmap.md");
    }
}
