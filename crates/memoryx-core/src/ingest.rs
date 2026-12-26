use std::fs;
use std::path::Path;

use chrono::Utc;
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};

use crate::disclosure::truncate_chars;
use crate::guard::{contains_prompt_injection, sanitize_for_distill};
use crate::storage::MemoryStore;
use crate::tokenizer::tokenize;
use crate::types::{Hall, IngestReport, Result, SaveMemoryInput, SourceRef, TrustTier};

const MAX_FILE_BYTES: u64 = 128 * 1024;
const MAX_FILES: usize = 20;

const ROOT_WHITELIST: &[&str] = &[
    "README.md",
    "ARCHITECTURE.md",
    "CLAUDE.md",
    "AGENTS.md",
    "package.json",
    "Cargo.toml",
    "pyproject.toml",
    "go.mod",
];

impl MemoryStore {
    /// Content-addressed (SHA-256) incremental cold-start ingestion of high-signal repo docs.
    /// Zero Python dependencies; skips unchanged files and filters indirect prompt injection.
    pub fn ingest_workspace(
        &self,
        cwd: &Path,
        wing_slug: Option<&str>,
        force: bool,
    ) -> Result<IngestReport> {
        let wing = self.resolve_wing(wing_slug, Some(&cwd.to_string_lossy()))?;
        let mut report = IngestReport {
            wing_slug: wing.clone(),
            ..Default::default()
        };

        let mut candidates: Vec<String> = Vec::new();
        for name in ROOT_WHITELIST {
            let p = cwd.join(name);
            if p.is_file() {
                candidates.push((*name).to_string());
            }
        }
        let adr_dir = cwd.join("docs").join("adr");
        if adr_dir.is_dir() {
            if let Ok(entries) = fs::read_dir(&adr_dir) {
                let mut adr_paths: Vec<String> = entries
                    .flatten()
                    .filter_map(|e| {
                        let p = e.path();
                        if p.is_file() && p.extension().and_then(|x| x.to_str()) == Some("md") {
                            let name = p.file_name()?.to_str()?;
                            Some(format!("docs/adr/{name}"))
                        } else {
                            None
                        }
                    })
                    .collect();
                adr_paths.sort();
                candidates.extend(adr_paths);
            }
        }
        candidates.truncate(MAX_FILES);

        for rel_path in candidates {
            let full_path = cwd.join(&rel_path);
            let Ok(meta) = fs::metadata(&full_path) else {
                continue;
            };
            if meta.len() == 0 || meta.len() > MAX_FILE_BYTES {
                continue;
            }
            let Ok(raw) = fs::read_to_string(&full_path) else {
                continue;
            };
            report.files_scanned += 1;

            let mut hasher = Sha256::new();
            hasher.update(raw.as_bytes());
            let content_hash = format!("{:x}", hasher.finalize());

            if !force {
                let prev_hash: Option<String> = self
                    .conn
                    .query_row(
                        "SELECT content_hash FROM ingested_files WHERE wing_slug = ?1 AND rel_path = ?2",
                        params![wing, rel_path],
                        |r| r.get(0),
                    )
                    .optional()?;
                if prev_hash.as_deref() == Some(content_hash.as_str()) {
                    report.skipped_unchanged += 1;
                    continue;
                }
            }

            let sanitized = sanitize_for_distill(&raw);
            if sanitized.trim().is_empty() && contains_prompt_injection(&raw) {
                report.skipped_injection += 1;
                continue;
            }

            let (hall, title, summary, body, keywords) =
                extract_doc_card(&rel_path, &sanitized);
            if title.is_empty() || summary.is_empty() {
                continue;
            }

            let saved = self.save_memory(SaveMemoryInput {
                wing_slug: Some(wing.clone()),
                cwd: None,
                room_slug: Some(if rel_path.starts_with("docs/adr/") {
                    "architecture".to_string()
                } else {
                    "atlas".to_string()
                }),
                hall,
                title,
                summary,
                body: Some(body),
                keywords: Some(keywords),
                cause: None,
                outcome: None,
                prevention: None,
                drawer_id: None,
                source_host: Some("memoryx-ingest".to_string()),
                session_id: None,
                importance: Some(if hall == Hall::Decisions { 0.86 } else { 0.82 }),
                confidence: Some(0.88),
                supersedes_id: None,
                external_embedding: None,
                stale_after: None,
                sources: Some(vec![SourceRef {
                    kind: "file".to_string(),
                    ref_id: rel_path.clone(),
                    label: Some(rel_path.clone()),
                    content_hash: Some(content_hash.clone()),
                }]),
                trust_tier: Some(TrustTier::AgentWritten),
            })?;

            let now = Utc::now().to_rfc3339();
            let mem_ids_json = serde_json::to_string(&vec![saved.id.clone()])?;
            self.conn.execute(
                r#"
                INSERT INTO ingested_files (wing_slug, rel_path, content_hash, memory_ids_json, ingested_at)
                VALUES (?1, ?2, ?3, ?4, ?5)
                ON CONFLICT(wing_slug, rel_path) DO UPDATE SET
                    content_hash = excluded.content_hash,
                    memory_ids_json = excluded.memory_ids_json,
                    ingested_at = excluded.ingested_at
                "#,
                params![wing, rel_path, content_hash, mem_ids_json, now],
            )?;

            report.files_ingested += 1;
            report.memories_created += 1;
            report.memory_ids.push(saved.id);
        }

        if report.memories_created > 0 {
            let _ = self.mark_brief_stale(&wing);
        }
        Ok(report)
    }
}

fn extract_doc_card(rel_path: &str, text: &str) -> (Hall, String, String, String, Vec<String>) {
    let is_adr = rel_path.starts_with("docs/adr/");
    let hall = if is_adr { Hall::Decisions } else { Hall::Atlas };

    if rel_path == "package.json" {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(text) {
            let name = v.get("name").and_then(|x| x.as_str()).unwrap_or("package");
            let desc = v
                .get("description")
                .and_then(|x| x.as_str())
                .unwrap_or("Node.js/TypeScript package");
            let scripts: Vec<String> = v
                .get("scripts")
                .and_then(|x| x.as_object())
                .map(|m| m.keys().take(8).cloned().collect())
                .unwrap_or_default();
            let summary = if scripts.is_empty() {
                truncate_chars(desc, 220)
            } else {
                truncate_chars(&format!("{desc} | scripts: {}", scripts.join(", ")), 240)
            };
            let title = format!("package.json — {name}");
            let body = truncate_chars(text, 800);
            let kws = build_keywords(&[name, "package.json", &scripts.join(" ")]);
            return (Hall::Atlas, title, summary, body, kws);
        }
    }

    if rel_path == "Cargo.toml" {
        let mut names = Vec::new();
        for line in text.lines() {
            let t = line.trim();
            if let Some(rest) = t.strip_prefix("name") {
                if let Some((_, val)) = rest.split_once('=') {
                    let clean = val.trim().trim_matches('"').trim_matches('\'');
                    if !clean.is_empty() {
                        names.push(clean.to_string());
                    }
                }
            }
        }
        let label = names.first().map(String::as_str).unwrap_or("Rust workspace");
        let summary = truncate_chars(&format!("Rust Cargo manifest ({})", names.join(", ")), 220);
        let body = truncate_chars(text, 800);
        return (
            Hall::Atlas,
            format!("Cargo.toml — {label}"),
            summary,
            body,
            build_keywords(&["rust", "cargo", label]),
        );
    }

    // Markdown or generic manifest
    let mut heading: Option<String> = None;
    let mut summary_parts: Vec<String> = Vec::new();
    let mut in_fence = false;
    for line in text.lines() {
        let t = line.trim();
        if t.starts_with("```") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence || t.is_empty() {
            continue;
        }
        if heading.is_none() && t.starts_with('#') {
            heading = Some(t.trim_start_matches('#').trim().to_string());
            continue;
        }
        if !t.starts_with('#') && !t.starts_with("---") && !t.starts_with("|--") {
            summary_parts.push(t.trim_start_matches(['>', '-', '*', ' ']).to_string());
            if summary_parts.iter().map(|s| s.chars().count()).sum::<usize>() >= 180 {
                break;
            }
        }
    }

    let title = truncate_chars(
        &format!(
            "{} — {}",
            rel_path,
            heading.as_deref().unwrap_or(rel_path)
        ),
        68,
    );
    let summary = truncate_chars(&summary_parts.join(" "), 240);
    let body = truncate_chars(text, 900);
    let kws = build_keywords(&[rel_path, heading.as_deref().unwrap_or(""), &summary]);
    (hall, title, summary, body, kws)
}

fn build_keywords(parts: &[&str]) -> Vec<String> {
    let mut out = Vec::new();
    for p in parts {
        for tok in tokenize(p) {
            if tok.chars().count() >= 2 && !out.contains(&tok) {
                out.push(tok);
                if out.len() >= 8 {
                    return out;
                }
            }
        }
    }
    out
}
