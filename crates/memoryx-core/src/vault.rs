use std::fmt::Write as _;
use std::fs;
use std::path::Path;

use crate::storage::{render_obsidian_note_markdown, MemoryStore};
use crate::types::{source_host_label, Hall, MemoryStatus, Result};

/// Mirror MemoryX Palace into human-readable Obsidian-compatible Markdown files:
/// - `<wing>/notes/<id>.md`: Atomic Zettelkasten notes with YAML frontmatter, `[[wikilinks]]`, and Backlinks
/// - `<wing>/<hall>.md`: Hall MOC linking into atomic notes
/// - `INDEX.md`: Top-level Obsidian Vault index
pub fn sync_vault(store: &MemoryStore, vault_dir: &Path) -> Result<usize> {
    fs::create_dir_all(vault_dir)?;
    let wings = store.list_wings()?;
    let mut files_written = 0usize;

    // Top-level index
    let mut index_md = String::new();
    writeln!(&mut index_md, "# MemoryX Palace Vault\n").ok();
    for w in &wings {
        writeln!(
            &mut index_md,
            "- [[{}/BRIEF|{}]] (`{}`)",
            w.slug, w.name, w.slug
        )
        .ok();
    }
    fs::write(vault_dir.join("INDEX.md"), index_md)?;
    files_written += 1;

    for w in wings {
        let wing_dir = vault_dir.join(&w.slug);
        let notes_dir = wing_dir.join("notes");
        fs::create_dir_all(&notes_dir)?;

        // Write BRIEF.md
        let brief = store.get_or_build_l1_brief(Some(&w.slug), None, false)?;
        let brief_doc = format!(
            "---\nwing: {}\nname: {}\nest_tokens: {}\ngenerated_at: {}\n---\n\n{}\n",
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

            let mut md = String::new();
            writeln!(
                &mut md,
                "---\nwing: {}\nhall: {}\n---\n\n# {} — {}\n",
                w.slug,
                hall.as_str(),
                w.name,
                hall.label_zh()
            )
            .ok();

            for m in active.into_iter().chain(superseded.into_iter()) {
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
    }

    Ok(files_written)
}
