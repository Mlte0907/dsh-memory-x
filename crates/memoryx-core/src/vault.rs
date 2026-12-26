use std::collections::HashSet;
use std::fmt::Write as _;
use std::fs;
use std::path::Path;

use crate::storage::{render_obsidian_note_markdown, MemoryStore};
use crate::types::{source_host_label, Hall, MemoryStatus, Result};

/// Mirror MemoryX Palace into human-readable Obsidian + OKF v0.3 compatible Markdown files:
/// - `index.md` & `INDEX.md`: Top-level catalog
/// - `<wing>/index.md` & `<wing>/BRIEF.md`: Wing-level progressive disclosure catalog
/// - `<wing>/notes/<id>.md`: Atomic notes with OKF v0.3 YAML frontmatter, `[[wikilinks]]`, and evidence footnotes
/// - `<wing>/<hall>.md`: Hall MOC linking into atomic notes
pub fn sync_vault(store: &MemoryStore, vault_dir: &Path) -> Result<usize> {
    fs::create_dir_all(vault_dir)?;
    let wings = store.list_wings()?;
    let mut files_written = 0usize;

    // Top-level catalog (both Obsidian wikilinks and OKF v0.3 relative links in one file,
    // avoiding case-insensitive filesystem collisions between INDEX.md and index.md).
    let mut index_md = String::new();
    writeln!(
        &mut index_md,
        "---\nokf_version: \"0.3\"\ntype: catalog\ntitle: \"MemoryX Palace Vault\"\n---\n\n# MemoryX Palace Vault\n"
    )
    .ok();
    for w in &wings {
        writeln!(
            &mut index_md,
            "- [{}](./{}/index.md) · [[{}/BRIEF|Brief]] (`{}`)",
            w.name, w.slug, w.slug, w.slug
        )
        .ok();
    }
    fs::write(vault_dir.join("index.md"), index_md)?;
    files_written += 1;

    for w in wings {
        let wing_dir = vault_dir.join(&w.slug);
        let notes_dir = wing_dir.join("notes");
        fs::create_dir_all(&notes_dir)?;
        let mut live_note_ids: HashSet<String> = HashSet::new();
        let mut hall_links: Vec<(Hall, usize)> = Vec::new();

        // Write BRIEF.md
        let brief = store.get_or_build_l1_brief(Some(&w.slug), None, false)?;
        let brief_doc = format!(
            "---\nokf_version: \"0.3\"\nwing: {}\nname: {}\nest_tokens: {}\ngenerated_at: {}\n---\n\n{}\n",
            w.slug,
            w.name,
            brief.est_tokens,
            brief.generated_at.to_rfc3339(),
            brief.brief_markdown
        );
        fs::write(wing_dir.join("BRIEF.md"), brief_doc)?;
        files_written += 1;

        for hall in [
            Hall::Atlas,
            Hall::Decisions,
            Hall::Pitfalls,
            Hall::GoldenCases,
            Hall::Profile,
        ] {
            let active = store.list_memories(Some(&w.slug), Some(hall), Some(MemoryStatus::Active), 200)?;
            let superseded =
                store.list_memories(Some(&w.slug), Some(hall), Some(MemoryStatus::Superseded), 50)?;
            if active.is_empty() && superseded.is_empty() {
                continue;
            }
            hall_links.push((hall, active.len()));

            let mut md = String::new();
            writeln!(
                &mut md,
                "---\nokf_version: \"0.3\"\nwing: {}\nhall: {}\n---\n\n# {} — {}\n",
                w.slug,
                hall.as_str(),
                w.name,
                hall.label_zh()
            )
            .ok();

            for m in active.into_iter().chain(superseded.into_iter()) {
                live_note_ids.insert(m.id.clone());
                let badge = match m.status {
                    MemoryStatus::Active => "ACTIVE",
                    MemoryStatus::Superseded => "SUPERSEDED",
                    MemoryStatus::Archived => "ARCHIVED",
                };
                let (outgoing, backlinks) = store.get_note_links(&m.id)?;
                let note_md = render_obsidian_note_markdown(&m, &outgoing, &backlinks);
                fs::write(notes_dir.join(format!("{}.md", m.id)), note_md)?;
                files_written += 1;

                writeln!(
                    &mut md,
                    "## [{}] [[{}/notes/{}|{}]] (`{}`)\n",
                    badge, m.wing_slug, m.id, m.title, m.id
                )
                .ok();
                writeln!(
                    &mut md,
                    "- **Room**: `{}` | **Agent**: `{}` ({}) | **Strength**: {:.2} | **Recalls**: {}",
                    m.room_slug,
                    m.source_host,
                    source_host_label(&m.source_host),
                    m.strength,
                    m.recall_count
                )
                .ok();
                if let Some(sb) = m.superseded_by.as_deref() {
                    writeln!(&mut md, "- **Superseded by**: [[{}/notes/{}|{}]]", m.wing_slug, sb, sb).ok();
                }
                if !m.keywords.is_empty() {
                    writeln!(&mut md, "- **Keywords**: {}", m.keywords.join(", ")).ok();
                }
                writeln!(&mut md, "\n{}\n", m.summary).ok();
                if let Some(c) = m.cause.as_deref() {
                    writeln!(&mut md, "- **Cause**: {c}").ok();
                }
                if let Some(p) = m.prevention.as_deref() {
                    writeln!(&mut md, "- **Prevention**: {p}").ok();
                }
                if !outgoing.is_empty() || !backlinks.is_empty() {
                    writeln!(&mut md, "- **Links**:").ok();
                    for r in &outgoing {
                        writeln!(
                            &mut md,
                            "  - → `{}` [[{}/notes/{}|{}]] (`{}`)",
                            r.relation, r.wing_slug, r.id, r.title, r.source_host
                        )
                        .ok();
                    }
                    for r in &backlinks {
                        writeln!(
                            &mut md,
                            "  - ← `{}` [[{}/notes/{}|{}]] (`{}`)",
                            r.relation, r.wing_slug, r.id, r.title, r.source_host
                        )
                        .ok();
                    }
                }
                writeln!(&mut md, "\n---\n").ok();
            }

            fs::write(wing_dir.join(format!("{}.md", hall.as_str())), md)?;
            files_written += 1;
        }

        // Write OKF v0.3 wing-level index.md
        let mut wing_index = String::new();
        writeln!(
            &mut wing_index,
            "---\nokf_version: \"0.3\"\ntype: catalog\nwing: {}\ntitle: \"{}\"\nest_tokens: {}\n---\n\n# {}\n\n- [Project Brief](./BRIEF.md)\n",
            w.slug, w.name, brief.est_tokens, w.name
        )
        .ok();
        for (hall, count) in hall_links {
            writeln!(
                &mut wing_index,
                "- [{} ({})](./{}.md) — {count} active",
                hall.label_zh(),
                hall.as_str(),
                hall.as_str()
            )
            .ok();
        }
        fs::write(wing_dir.join("index.md"), wing_index)?;
        files_written += 1;

        // Clean up ghost note files for archived/deleted memories
        if let Ok(entries) = fs::read_dir(&notes_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) == Some("md") {
                    if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                        if !live_note_ids.contains(stem) {
                            let _ = fs::remove_file(path);
                        }
                    }
                }
            }
        }
    }

    Ok(files_written)
}
