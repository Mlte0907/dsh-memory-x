use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;

use chrono::Utc;
use rusqlite::params;

use crate::disclosure::estimate_tokens;
use crate::storage::{effective_trust_tier, sanitize_slug, MemoryStore};
use crate::types::{LintIssue, LintReport, MemoryCard, MemoryStatus, Result};

const MAX_BRIEF_TOKENS: usize = 600;

impl MemoryStore {
    /// Autonomous health audit (and optional safe self-healing) inspired by OKF `vault-lint`:
    /// 1. Repair broken, cyclic, or multi-hop `superseded_by` chains.
    /// 2. Remove self-loop or dangling tunnels (missing/archived endpoints).
    /// 3. Enforce L1 brief token budget (<= 600 tokens) by rebuilding oversized briefs.
    /// 4. Govern expired `stale_after` cards (archive zero-recall low-strength; warn valuable).
    /// 5. Remove ghost `.md` files from Vault `notes/` directories.
    pub fn lint(
        &self,
        wing_slug: Option<&str>,
        vault_dir: Option<&Path>,
        auto_fix: bool,
    ) -> Result<LintReport> {
        let mut report = LintReport::default();
        let now = Utc::now();

        let wings: Vec<String> = match wing_slug {
            Some(w) => vec![sanitize_slug(w)],
            None => self.list_wings()?.into_iter().map(|w| w.slug).collect(),
        };
        report.checked_wings = wings.len();

        // Build global memory map across all wings for link/chain validation.
        let mut all_cards: HashMap<String, MemoryCard> = HashMap::new();
        for w in self.list_wings()? {
            for st in [
                MemoryStatus::Active,
                MemoryStatus::Superseded,
                MemoryStatus::Archived,
            ] {
                for card in self.list_memories(Some(&w.slug), None, Some(st), 1000)? {
                    all_cards.insert(card.id.clone(), card);
                }
            }
        }
        report.checked_memories = all_cards.len();

        let wing_filter: HashSet<String> = wings.iter().cloned().collect();

        // 1. Check & heal `superseded_by` chains
        for card in all_cards.values() {
            if !wing_filter.contains(&card.wing_slug) {
                continue;
            }
            let Some(target) = card.superseded_by.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
                continue;
            };

            // 1a. Self-loop
            if target == card.id {
                let mut fixed = false;
                if auto_fix {
                    self.conn.execute(
                        "UPDATE memories SET status = 'active', superseded_by = NULL, valid_until = NULL, updated_at = ?2 WHERE id = ?1",
                        params![card.id, now.to_rfc3339()],
                    )?;
                    fixed = true;
                    report.issues_fixed += 1;
                }
                report.issues.push(LintIssue {
                    kind: "superseded_self_loop".to_string(),
                    severity: "error".to_string(),
                    wing_slug: Some(card.wing_slug.clone()),
                    target_id: Some(card.id.clone()),
                    message: format!("memory {} supersedes itself", card.id),
                    fixed,
                });
                continue;
            }

            // 1b. Broken target
            if !all_cards.contains_key(target) {
                let mut fixed = false;
                if auto_fix {
                    self.conn.execute(
                        "UPDATE memories SET superseded_by = NULL, status = CASE WHEN status = 'superseded' THEN 'active' ELSE status END, valid_until = NULL, updated_at = ?2 WHERE id = ?1",
                        params![card.id, now.to_rfc3339()],
                    )?;
                    fixed = true;
                    report.issues_fixed += 1;
                }
                report.issues.push(LintIssue {
                    kind: "superseded_broken_link".to_string(),
                    severity: "error".to_string(),
                    wing_slug: Some(card.wing_slug.clone()),
                    target_id: Some(card.id.clone()),
                    message: format!("memory {} points to missing superseded_by {}", card.id, target),
                    fixed,
                });
                continue;
            }

            // 1c. Follow chain to detect cycles or multi-hop chains
            let mut visited: Vec<String> = vec![card.id.clone()];
            let mut cur = target.to_string();
            let mut cycle = false;
            for _ in 0..32 {
                if visited.iter().any(|v| v == &cur) {
                    cycle = true;
                    break;
                }
                visited.push(cur.clone());
                let next = all_cards
                    .get(&cur)
                    .and_then(|c| c.superseded_by.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty());
                match next {
                    Some(n) if all_cards.contains_key(n) => cur = n.to_string(),
                    _ => break,
                }
            }

            if cycle {
                // Keep the newest card in the cycle active and clear its superseded_by.
                let newest_id = visited
                    .iter()
                    .filter_map(|id| all_cards.get(id))
                    .max_by_key(|c| c.updated_at)
                    .map(|c| c.id.clone())
                    .unwrap_or_else(|| card.id.clone());

                if card.id == newest_id {
                    let mut fixed = false;
                    if auto_fix {
                        self.conn.execute(
                            "UPDATE memories SET status = 'active', superseded_by = NULL, valid_until = NULL, updated_at = ?2 WHERE id = ?1",
                            params![card.id, now.to_rfc3339()],
                        )?;
                        fixed = true;
                        report.issues_fixed += 1;
                    }
                    report.issues.push(LintIssue {
                        kind: "superseded_cycle".to_string(),
                        severity: "error".to_string(),
                        wing_slug: Some(card.wing_slug.clone()),
                        target_id: Some(card.id.clone()),
                        message: format!("superseded_by cycle broken at newest memory {}", card.id),
                        fixed,
                    });
                }
            } else if cur != target {
                // Multi-hop chain A -> B -> C; flatten to A -> C
                let mut fixed = false;
                if auto_fix {
                    self.conn.execute(
                        "UPDATE memories SET superseded_by = ?2 WHERE id = ?1",
                        params![card.id, cur],
                    )?;
                    fixed = true;
                    report.issues_fixed += 1;
                }
                report.issues.push(LintIssue {
                    kind: "superseded_multihop".to_string(),
                    severity: "warning".to_string(),
                    wing_slug: Some(card.wing_slug.clone()),
                    target_id: Some(card.id.clone()),
                    message: format!("flattened superseded chain {} -> {} -> {}", card.id, target, cur),
                    fixed,
                });
            }
        }

        // 2. Dangling or self-loop tunnels
        let mut stale_tunnels: Vec<(String, String, String)> = Vec::new();
        {
            let mut stmt = self
                .conn
                .prepare("SELECT id, from_memory_id, to_memory_id FROM tunnels")?;
            let rows = stmt.query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                ))
            })?;
            for r in rows {
                let (tid, from_id, to_id) = r?;
                let from_ok = all_cards
                    .get(&from_id)
                    .map(|c| c.status != MemoryStatus::Archived)
                    .unwrap_or(false);
                let to_ok = all_cards
                    .get(&to_id)
                    .map(|c| c.status != MemoryStatus::Archived)
                    .unwrap_or(false);
                if from_id == to_id || !from_ok || !to_ok {
                    stale_tunnels.push((tid, from_id, to_id));
                }
            }
        }
        for (tid, from_id, to_id) in stale_tunnels {
            let mut fixed = false;
            if auto_fix {
                self.conn
                    .execute("DELETE FROM tunnels WHERE id = ?1", params![tid])?;
                fixed = true;
                report.issues_fixed += 1;
            }
            report.issues.push(LintIssue {
                kind: "dangling_tunnel".to_string(),
                severity: "warning".to_string(),
                wing_slug: None,
                target_id: Some(tid),
                message: format!("tunnel between {from_id} and {to_id} is self-loop or references archived/missing node"),
                fixed,
            });
        }

        // 3. L1 brief token budget guard
        for w in &wings {
            if let Some((brief, _)) = self.get_cached_brief(w)? {
                let tokens = estimate_tokens(&brief.brief_markdown);
                if tokens > MAX_BRIEF_TOKENS {
                    let mut fixed = false;
                    if auto_fix {
                        let rebuilt = self.build_l1_brief(w)?;
                        self.save_cached_brief(&rebuilt)?;
                        fixed = true;
                        report.issues_fixed += 1;
                    }
                    report.issues.push(LintIssue {
                        kind: "brief_over_budget".to_string(),
                        severity: "warning".to_string(),
                        wing_slug: Some(w.clone()),
                        target_id: None,
                        message: format!("L1 brief for wing `{w}` is {tokens} tokens (limit {MAX_BRIEF_TOKENS})"),
                        fixed,
                    });
                }
            }
        }

        // 4. Expired `stale_after` governance
        for card in all_cards.values() {
            if !wing_filter.contains(&card.wing_slug) || card.status != MemoryStatus::Active {
                continue;
            }
            let Some(stale_at) = card.stale_after else {
                continue;
            };
            if now <= stale_at {
                continue;
            }
            if card.recall_count == 0 && card.strength < 1.1 {
                let mut fixed = false;
                if auto_fix {
                    self.archive_memory(&card.id)?;
                    fixed = true;
                    report.issues_fixed += 1;
                }
                report.issues.push(LintIssue {
                    kind: "expired_low_value".to_string(),
                    severity: "warning".to_string(),
                    wing_slug: Some(card.wing_slug.clone()),
                    target_id: Some(card.id.clone()),
                    message: format!("expired low-use memory {} archived (stale_after={})", card.id, stale_at.to_rfc3339()),
                    fixed,
                });
            } else {
                report.stale_warnings += 1;
                report.issues.push(LintIssue {
                    kind: "stale_review_needed".to_string(),
                    severity: "info".to_string(),
                    wing_slug: Some(card.wing_slug.clone()),
                    target_id: Some(card.id.clone()),
                    message: format!(
                        "valuable memory {} ({}) passed stale_after={}, recall score softened",
                        card.id,
                        effective_trust_tier(card).as_str(),
                        stale_at.to_rfc3339()
                    ),
                    fixed: false,
                });
            }
        }

        // 5. Vault ghost `.md` cleanup
        if let Some(vdir) = vault_dir {
            for w in &wings {
                let notes_dir = vdir.join(w).join("notes");
                if !notes_dir.is_dir() {
                    continue;
                }
                let Ok(entries) = fs::read_dir(&notes_dir) else {
                    continue;
                };
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.extension().and_then(|e| e.to_str()) != Some("md") {
                        continue;
                    }
                    let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
                        continue;
                    };
                    let valid = all_cards
                        .get(stem)
                        .map(|c| c.status != MemoryStatus::Archived)
                        .unwrap_or(false);
                    if !valid {
                        let mut fixed = false;
                        if auto_fix && fs::remove_file(&path).is_ok() {
                            fixed = true;
                            report.issues_fixed += 1;
                            report.ghost_files_removed += 1;
                        }
                        report.issues.push(LintIssue {
                            kind: "vault_ghost_file".to_string(),
                            severity: "info".to_string(),
                            wing_slug: Some(w.clone()),
                            target_id: Some(stem.to_string()),
                            message: format!("ghost vault note file {stem}.md has no non-archived memory"),
                            fixed,
                        });
                    }
                }
            }
        }

        report.issues_found = report.issues.len();
        Ok(report)
    }
}
