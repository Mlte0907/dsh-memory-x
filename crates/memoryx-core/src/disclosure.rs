use std::fmt::Write;

use chrono::Utc;

use crate::storage::{MemoryStore, GLOBAL_WING};
use crate::types::{Hall, MemoryStatus, ProjectBrief, Result};

/// Rough token estimator handling mixed CJK (~1.2 chars/tok) and ASCII (~4 chars/tok).
pub fn estimate_tokens(text: &str) -> usize {
    let mut cjk = 0usize;
    let mut ascii = 0usize;
    for ch in text.chars() {
        if (ch as u32) >= 0x2E80 {
            cjk += 1;
        } else {
            ascii += 1;
        }
    }
    ((cjk as f64 / 1.15) + (ascii as f64 / 3.8)).ceil() as usize
}

impl MemoryStore {
    /// L0 Identity (~120-180 tokens): concise preferences + active project wing directory.
    /// Designed to stay stable for KV-cache efficiency.
    pub fn render_l0_identity(&self) -> Result<String> {
        let profiles = self.list_memories(Some(GLOBAL_WING), Some(Hall::Profile), Some(MemoryStatus::Active), 6)?;
        let wings = self.list_wings()?;
        let mut out = String::new();
        writeln!(&mut out, "## L0 Brain Identity").ok();
        if profiles.is_empty() {
            writeln!(&mut out, "- Preferences: local-first, token-efficient, avoid repeating past pitfalls.").ok();
        } else {
            for p in profiles {
                writeln!(&mut out, "- {}: {}", p.title, truncate_chars(&p.summary, 110)).ok();
            }
        }
        let project_wings: Vec<String> = wings
            .into_iter()
            .filter(|w| w.slug != GLOBAL_WING)
            .take(8)
            .map(|w| w.slug)
            .collect();
        if !project_wings.is_empty() {
            writeln!(&mut out, "- Active Wings: {}", project_wings.join(", ")).ok();
        }
        Ok(out.trim_end().to_string())
    }

    /// L1 One-Page Project Brief (~350-500 tokens): eliminates cold-start codebase re-discovery
    /// across DSH, Claude Code, Cursor, and Antigravity.
    pub fn get_or_build_l1_brief(
        &self,
        wing_slug: Option<&str>,
        cwd: Option<&str>,
        record_saving: bool,
    ) -> Result<ProjectBrief> {
        let wing = self.resolve_wing(wing_slug, cwd)?;
        if let Some((cached, stale)) = self.get_cached_brief(&wing)? {
            if !stale {
                if record_saving && cached.est_tokens > 0 {
                    // Cold-start exploration without brief typically costs ~6,000+ tokens of glob/grep/read.
                    let saved = 5500_i64.saturating_sub(cached.est_tokens as i64).max(0);
                    let _ = self.record_token_saving(&wing, "l1_brief_hit", saved);
                }
                return Ok(cached);
            }
        }

        let brief = self.build_l1_brief(&wing)?;
        self.save_cached_brief(&brief)?;
        if record_saving {
            let saved = 5500_i64.saturating_sub(brief.est_tokens as i64).max(0);
            let _ = self.record_token_saving(&wing, "l1_brief_built", saved);
        }
        Ok(brief)
    }

    pub fn build_l1_brief(&self, wing_slug: &str) -> Result<ProjectBrief> {
        let wing = self.resolve_wing(Some(wing_slug), None)?;
        let rooms = self.list_rooms(&wing)?;
        let atlas = self.list_memories(Some(&wing), Some(Hall::Atlas), Some(MemoryStatus::Active), 3)?;
        let decisions =
            self.list_memories(Some(&wing), Some(Hall::Decisions), Some(MemoryStatus::Active), 5)?;
        let pitfalls =
            self.list_memories(Some(&wing), Some(Hall::Pitfalls), Some(MemoryStatus::Active), 5)?;
        let golden = self.list_memories(
            Some(&wing),
            Some(Hall::GoldenCases),
            Some(MemoryStatus::Active),
            5,
        )?;
        let global_pitfalls = if wing != GLOBAL_WING {
            self.list_memories(Some(GLOBAL_WING), Some(Hall::Pitfalls), Some(MemoryStatus::Active), 3)?
        } else {
            Vec::new()
        };

        let mut out = String::new();
        writeln!(&mut out, "## L1 Project Brief — `{wing}`").ok();

        let room_names: Vec<&str> = rooms.iter().map(|r| r.slug.as_str()).collect();
        if !room_names.is_empty() {
            writeln!(&mut out, "**Rooms**: {}", room_names.join(", ")).ok();
        }

        if atlas.is_empty() && decisions.is_empty() && pitfalls.is_empty() && golden.is_empty() {
            writeln!(
                &mut out,
                "_No curated cards in `{wing}` yet. Use `memory_write` or `memory_code` to store atlas, decisions, pitfalls, and golden cases._"
            )
            .ok();
        }

        if !atlas.is_empty() {
            writeln!(&mut out, "\n### Atlas").ok();
            for m in atlas {
                writeln!(&mut out, "- [{} | via {}] **{}**: {}", m.id, m.source_host, m.title, truncate_chars(&m.summary, 140)).ok();
            }
        }
        if !pitfalls.is_empty() {
            writeln!(&mut out, "\n### Pitfalls (Avoid Repeating)").ok();
            for m in pitfalls {
                let prev = m
                    .prevention
                    .as_deref()
                    .map(|p| format!(" | Rule: {}", truncate_chars(p, 80)))
                    .unwrap_or_default();
                writeln!(
                    &mut out,
                    "- [{} | via {}] **{}**: {}{}",
                    m.id,
                    m.source_host,
                    m.title,
                    truncate_chars(&m.summary, 120),
                    prev
                )
                .ok();
            }
        }
        if !decisions.is_empty() {
            writeln!(&mut out, "\n### Decisions").ok();
            for m in decisions {
                writeln!(&mut out, "- [{} | via {}] **{}**: {}", m.id, m.source_host, m.title, truncate_chars(&m.summary, 120)).ok();
            }
        }
        if !golden.is_empty() {
            writeln!(&mut out, "\n### Golden Cases").ok();
            for m in golden {
                writeln!(&mut out, "- [{} | via {}] **{}**: {}", m.id, m.source_host, m.title, truncate_chars(&m.summary, 120)).ok();
            }
        }
        if !global_pitfalls.is_empty() {
            writeln!(&mut out, "\n### Cross-Project Global Guardrails").ok();
            for m in global_pitfalls {
                writeln!(&mut out, "- [{} | via {}] **{}**: {}", m.id, m.source_host, m.title, truncate_chars(&m.summary, 100)).ok();
            }
        }

        let mut brief_markdown = out.trim_end().to_string();
        let mut est_tokens = estimate_tokens(&brief_markdown);
        if est_tokens > 600 {
            let max_lines = brief_markdown.lines().count().saturating_sub(1);
            let mut kept_lines: Vec<&str> = brief_markdown.lines().take(max_lines).collect();
            while !kept_lines.is_empty() {
                let candidate = format!("{}\n- _(...trimmed to fit 600-token budget; use `memory_recall` for more)_", kept_lines.join("\n"));
                let t = estimate_tokens(&candidate);
                if t <= 600 {
                    brief_markdown = candidate;
                    est_tokens = t;
                    break;
                }
                kept_lines.pop();
            }
        }
        Ok(ProjectBrief {
            wing_slug: wing,
            brief_markdown,
            est_tokens,
            generated_at: Utc::now(),
        })
    }

    /// Render combined L0 + L1 wake-up context for initial session injection.
    pub fn render_wakeup_context(&self, wing_slug: Option<&str>, cwd: Option<&str>) -> Result<(String, ProjectBrief)> {
        let l0 = self.render_l0_identity()?;
        let brief = self.get_or_build_l1_brief(wing_slug, cwd, true)?;
        let combined = format!("{l0}\n\n{}", brief.brief_markdown);
        Ok((combined, brief))
    }

    /// Render anti-amnesia recovery snapshot injected right after DSH compaction completes.
    pub fn render_post_compact_snapshot(
        &self,
        wing_slug: Option<&str>,
        cwd: Option<&str>,
        session_id: &str,
    ) -> Result<String> {
        let (wakeup, brief) = self.render_wakeup_context(wing_slug, cwd)?;
        let working = self.get_session_working_memories(session_id, 8)?;
        let drawers = self.list_session_drawers(session_id, 3)?;

        let mut out = String::new();
        writeln!(&mut out, "{wakeup}").ok();
        if !working.is_empty() {
            writeln!(&mut out, "\n### Session Working Memory (Recovered After Compaction)").ok();
            for m in working {
                writeln!(&mut out, "- [{}|{} | via {}] **{}**: {}", m.id, m.hall.as_str(), m.source_host, m.title, truncate_chars(&m.summary, 140)).ok();
            }
        }
        if !drawers.is_empty() {
            writeln!(&mut out, "\n### Latest Session Anchors (L3 Drawer IDs)").ok();
            for d in drawers {
                let snippet = truncate_chars(&d.content.replace('\n', " "), 120);
                let fenced = crate::guard::fence_untrusted_raw(&d.id, &d.source_host, &snippet);
                writeln!(&mut out, "- `{}` ({}):\n{}", d.id, d.role, fenced).ok();
            }
        }

        let _ = self.record_token_saving(&brief.wing_slug, "post_compact_recovery", 4000);
        Ok(out.trim_end().to_string())
    }
}

pub(crate) fn truncate_chars(s: &str, max_chars: usize) -> String {
    let mut chars = s.chars();
    let taken: String = chars.by_ref().take(max_chars).collect();
    if chars.next().is_some() {
        format!("{taken}…")
    } else {
        taken
    }
}
