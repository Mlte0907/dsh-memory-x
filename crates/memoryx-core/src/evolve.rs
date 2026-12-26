use chrono::Utc;
use std::collections::{HashMap, HashSet};
use std::path::Path;

use crate::disclosure::truncate_chars;
use crate::guard::{contains_prompt_injection, sanitize_for_distill};
use crate::storage::{MemoryStore, DEFAULT_ROOM, GLOBAL_WING};
use crate::tokenizer::{cosine_similarity, jaccard_tokens, tokenize};
use crate::types::{
    CaptureResult, CaptureTurnInput, ConsolidationReport, Hall, MemoryCard, MemoryStatus, Result,
    SaveMemoryInput, SourceRef, TrustTier, TunnelRelation,
};
use crate::vault::sync_vault;

impl MemoryStore {
    /// Capture raw turn text into L3 immutable drawers and optionally distill high-signal L2 cards.
    pub fn capture_turn(&self, input: &CaptureTurnInput) -> Result<CaptureResult> {
        let wing_slug = self.resolve_wing(input.wing_slug.as_deref(), input.cwd.as_deref())?;
        let room_slug = input.room_slug.as_deref().unwrap_or(DEFAULT_ROOM);
        let source_host = input.source_host.as_deref().unwrap_or("dsh");

        let mut drawer_ids = Vec::new();
        let mut combined_for_distill = String::new();
        let mut last_drawer_id: Option<String> = None;

        if let Some(u) = input.user_text.as_deref().map(str::trim) {
            if u.chars().count() >= 8 {
                let d = self.append_drawer(
                    &wing_slug,
                    Some(room_slug),
                    Some(&input.session_id),
                    source_host,
                    "user",
                    u,
                )?;
                last_drawer_id = Some(d.id.clone());
                drawer_ids.push(d.id);
                combined_for_distill.push_str(u);
                combined_for_distill.push('\n');
            }
        }

        if let Some(a) = input.assistant_text.as_deref().map(str::trim) {
            if a.chars().count() >= 12 {
                let d = self.append_drawer(
                    &wing_slug,
                    Some(room_slug),
                    Some(&input.session_id),
                    source_host,
                    "assistant",
                    a,
                )?;
                last_drawer_id = Some(d.id.clone());
                drawer_ids.push(d.id);
                combined_for_distill.push_str(a);
            }
        }

        let mut distilled_memory_ids = Vec::new();
        if input.distill.unwrap_or(true) && !combined_for_distill.trim().is_empty() {
            let safe_combined = sanitize_for_distill(&combined_for_distill);
            let mut candidates = extract_heuristic_candidates(&safe_combined);
            if candidates.is_empty() {
                if let (Some(u), Some(a)) = (
                    input.user_text.as_deref().map(str::trim),
                    input.assistant_text.as_deref().map(str::trim),
                ) {
                    let safe_u = sanitize_for_distill(u);
                    let safe_a = sanitize_for_distill(a);
                    if let Some(fallback) = distill_turn_overview(&safe_u, &safe_a) {
                        candidates.push(fallback);
                    }
                }
            }
            for (hall, title, summary, keywords) in candidates {
                if contains_prompt_injection(&title) || contains_prompt_injection(&summary) {
                    continue;
                }
                let existing = self.list_memories(Some(&wing_slug), Some(hall), Some(MemoryStatus::Active), 40)?;
                if let Some(dup) = existing
                    .iter()
                    .find(|m| jaccard_tokens(&format!("{} {}", m.title, m.summary), &format!("{title} {summary}")) >= 0.68)
                {
                    let _ = self.update_memory_strength_and_keywords(
                        &dup.id,
                        (dup.strength + 0.1).min(5.0),
                        dup.recall_count,
                        &dup.keywords,
                    );
                    let mut merged_sources = dup.sources.clone();
                    if let Some(did) = last_drawer_id.as_deref() {
                        if !merged_sources.iter().any(|s| s.kind == "drawer" && s.ref_id == did) {
                            merged_sources.push(SourceRef {
                                kind: "drawer".to_string(),
                                ref_id: did.to_string(),
                                label: None,
                                content_hash: None,
                            });
                        }
                    }
                    let cross_corroborated = dup.source_host != source_host
                        || dup.session_id.as_deref() != Some(input.session_id.as_str());
                    if cross_corroborated {
                        let _ = self.update_memory_trust_and_sources(
                            &dup.id,
                            TrustTier::EvidenceVerified,
                            Some(Utc::now()),
                            &merged_sources,
                        );
                    } else if merged_sources.len() != dup.sources.len() {
                        let _ = self.update_memory_trust_and_sources(
                            &dup.id,
                            dup.trust_tier,
                            dup.verified_at,
                            &merged_sources,
                        );
                    }
                    continue;
                }

                let saved = self.save_memory(SaveMemoryInput {
                    wing_slug: Some(wing_slug.clone()),
                    cwd: None,
                    room_slug: Some(room_slug.to_string()),
                    hall,
                    title,
                    summary,
                    body: None,
                    keywords: Some(keywords),
                    cause: None,
                    outcome: None,
                    prevention: None,
                    drawer_id: last_drawer_id.clone(),
                    source_host: Some(source_host.to_string()),
                    session_id: Some(input.session_id.clone()),
                    importance: Some(match hall {
                        Hall::Pitfalls | Hall::GoldenCases => 0.85,
                        Hall::Decisions | Hall::Profile | Hall::Atlas => 0.78,
                        _ => 0.65,
                    }),
                    confidence: Some(0.76),
                    supersedes_id: None,
                    external_embedding: None,
                    stale_after: None,
                    sources: None,
                    trust_tier: Some(TrustTier::AutoDistilled),
                })?;
                distilled_memory_ids.push(saved.id);
            }
        }

        Ok(CaptureResult {
            wing_slug,
            drawer_ids,
            distilled_memory_ids,
        })
    }

    /// Background "sleep / dream" self-evolution:
    /// 1. Merge near-duplicate cards within (wing, hall)
    /// 2. Supersede conflicting older decisions/rules (bi-temporal)
    /// 3. Promote recurring pitfalls / golden cases across >= 2 wings to global + create tunnels
    /// 4. Rebuild L1 project briefs
    /// 5. Optionally mirror to human-readable Markdown Vault
    pub fn consolidate(
        &self,
        wing_slug: Option<&str>,
        vault_dir: Option<&Path>,
    ) -> Result<ConsolidationReport> {
        let mut report = ConsolidationReport::default();

        let wings: Vec<String> = match wing_slug {
            Some(w) => vec![self.resolve_wing(Some(w), None)?],
            None => self.list_wings()?.into_iter().map(|w| w.slug).collect(),
        };

        // 0. Autonomous noise & stale pruning (runs before merge/promotion/brief rebuild)
        let now = Utc::now();
        for w in &wings {
            for hall in [
                Hall::Atlas,
                Hall::Decisions,
                Hall::Pitfalls,
                Hall::GoldenCases,
                Hall::Profile,
                Hall::Episodes,
            ] {
                let cards = self.list_memories(Some(w), Some(hall), Some(MemoryStatus::Active), 300)?;
                for card in cards {
                    if is_noisy_or_stale_card(&card, now) {
                        if self.archive_memory(&card.id).is_ok() {
                            report.auto_archived += 1;
                        }
                    }
                }
            }
        }

        // 1. Merge near-duplicates and 2. Bi-temporal conflict superseding
        for w in &wings {
            for hall in [
                Hall::Atlas,
                Hall::Decisions,
                Hall::Pitfalls,
                Hall::GoldenCases,
                Hall::Profile,
            ] {
                let cards = self.list_memories(Some(w), Some(hall), Some(MemoryStatus::Active), 200)?;
                let mut archived_ids: HashSet<String> = HashSet::new();

                for i in 0..cards.len() {
                    if archived_ids.contains(&cards[i].id) {
                        continue;
                    }
                    for j in (i + 1)..cards.len() {
                        if archived_ids.contains(&cards[j].id) {
                            continue;
                        }
                        let a = &cards[i];
                        let b = &cards[j];
                        let text_a = format!("{} {}", a.title, a.summary);
                        let text_b = format!("{} {}", b.title, b.summary);
                        let jac = jaccard_tokens(&text_a, &text_b);

                        let cos = match (self.get_vector(&a.id)?, self.get_vector(&b.id)?) {
                            (Some((va, _)), Some((vb, _))) if va.len() == vb.len() => {
                                cosine_similarity(&va, &vb) as f64
                            }
                            _ => 0.0,
                        };

                        let sim = 0.55 * jac + 0.45 * cos;
                        if sim >= 0.78 || jac >= 0.78 {
                            // `cards` is ordered newest-first; keep whichever has higher score or newer
                            let score_a = a.importance + (a.recall_count as f64) * 0.1;
                            let score_b = b.importance + (b.recall_count as f64) * 0.1;
                            let (keeper, victim) = if score_a >= score_b { (a, b) } else { (b, a) };

                            let mut merged_kw: Vec<String> = keeper.keywords.clone();
                            for kw in &victim.keywords {
                                if !merged_kw.contains(kw) {
                                    merged_kw.push(kw.clone());
                                }
                            }
                            let _ = self.update_memory_strength_and_keywords(
                                &keeper.id,
                                (keeper.strength + 0.25).min(5.0),
                                keeper.recall_count + victim.recall_count,
                                &merged_kw,
                            );
                            let mut merged_sources = keeper.sources.clone();
                            for src in &victim.sources {
                                if !merged_sources
                                    .iter()
                                    .any(|s| s.kind == src.kind && s.ref_id == src.ref_id)
                                {
                                    merged_sources.push(src.clone());
                                }
                            }
                            let cross_evidence = keeper.source_host != victim.source_host
                                || (keeper.session_id.is_some() && keeper.session_id != victim.session_id)
                                || merged_sources.len() >= 2;
                            let (new_tier, new_verified) = if cross_evidence {
                                (TrustTier::EvidenceVerified, Some(Utc::now()))
                            } else {
                                (keeper.trust_tier, keeper.verified_at)
                            };
                            let _ = self.update_memory_trust_and_sources(
                                &keeper.id,
                                new_tier,
                                new_verified,
                                &merged_sources,
                            );
                            let _ = self.archive_memory(&victim.id);
                            archived_ids.insert(victim.id.clone());
                            report.merged_duplicates += 1;
                        } else if matches!(hall, Hall::Decisions | Hall::Profile)
                            && a.room_slug == b.room_slug
                            && jac >= 0.45
                            && has_revision_cue(&format!("{} {}", a.title, a.summary))
                        {
                            // `a` is newer than `b` because list_memories sorts by updated_at DESC
                            let _ = self.supersede_memory(&b.id, &a.id, Some("auto-superseded during consolidation"));
                            archived_ids.insert(b.id.clone());
                            report.superseded_conflicts += 1;
                            report.created_tunnels += 1;
                        }
                    }
                }
            }
        }

        // 3. Cross-wing promotion for recurring pitfalls & golden_cases (when running global consolidation or multi-wing)
        let all_wings = self.list_wings()?;
        if all_wings.len() >= 3 {
            // at least 2 project wings + global
            for hall in [Hall::Pitfalls, Hall::GoldenCases] {
                let all_cards = self.list_memories(None, Some(hall), Some(MemoryStatus::Active), 300)?;
                let project_cards: Vec<&MemoryCard> = all_cards
                    .iter()
                    .filter(|c| c.wing_slug != GLOBAL_WING)
                    .collect();
                let global_cards: Vec<&MemoryCard> = all_cards
                    .iter()
                    .filter(|c| c.wing_slug == GLOBAL_WING)
                    .collect();

                let relation = if hall == Hall::Pitfalls {
                    TunnelRelation::SimilarPitfall
                } else {
                    TunnelRelation::ReusablePattern
                };

                let mut seen_pairs: HashSet<(String, String)> = HashSet::new();
                for i in 0..project_cards.len() {
                    for j in (i + 1)..project_cards.len() {
                        let a = project_cards[i];
                        let b = project_cards[j];
                        if a.wing_slug == b.wing_slug {
                            continue;
                        }
                        let pair_key = if a.id < b.id {
                            (a.id.clone(), b.id.clone())
                        } else {
                            (b.id.clone(), a.id.clone())
                        };
                        if !seen_pairs.insert(pair_key) {
                            continue;
                        }
                        let ta = format!("{} {}", a.title, a.summary);
                        let tb = format!("{} {}", b.title, b.summary);
                        let jac = jaccard_tokens(&ta, &tb);
                        let cos = match (self.get_vector(&a.id)?, self.get_vector(&b.id)?) {
                            (Some((va, _)), Some((vb, _))) if va.len() == vb.len() => {
                                cosine_similarity(&va, &vb) as f64
                            }
                            _ => 0.0,
                        };
                        if jac >= 0.42 || cos >= 0.72 {
                            let existing_tunnels = self.get_tunnels_for(&a.id)?;
                            let already_linked = existing_tunnels.iter().any(|t| {
                                (t.from_memory_id == a.id && t.to_memory_id == b.id)
                                    || (t.from_memory_id == b.id && t.to_memory_id == a.id)
                            });
                            if !already_linked {
                                self.add_tunnel(
                                    &a.id,
                                    &b.id,
                                    relation,
                                    Some(&format!("cross-wing match: {} <-> {}", a.wing_slug, b.wing_slug)),
                                )?;
                                report.created_tunnels += 1;
                            }

                            let already_global = global_cards.iter().any(|g| {
                                jaccard_tokens(&format!("{} {}", g.title, g.summary), &ta) >= 0.55
                            });
                            if !already_global {
                                let promoted = self.save_memory(SaveMemoryInput {
                                    wing_slug: Some(GLOBAL_WING.to_string()),
                                    cwd: None,
                                    room_slug: Some(DEFAULT_ROOM.to_string()),
                                    hall,
                                    title: format!("[Cross-Project] {}", a.title),
                                    summary: a.summary.clone(),
                                    body: Some(format!(
                                        "Promoted from `{}` ({}) and `{}` ({}).\n\n{}",
                                        a.wing_slug, a.id, b.wing_slug, b.id, a.body
                                    )),
                                    keywords: Some(a.keywords.clone()),
                                    cause: a.cause.clone(),
                                    outcome: a.outcome.clone(),
                                    prevention: a.prevention.clone(),
                                    drawer_id: a.drawer_id.clone(),
                                    source_host: Some("memoryx-evolve".to_string()),
                                    session_id: None,
                                    importance: Some(0.92),
                                    confidence: Some(0.90),
                                    supersedes_id: None,
                                    external_embedding: None,
                                    stale_after: None,
                                    sources: Some(merge_sources(&a.sources, &b.sources)),
                                    trust_tier: Some(TrustTier::EvidenceVerified),
                                })?;
                                let _ = self.add_tunnel(&promoted.id, &a.id, relation, Some("promoted source"));
                                let _ = self.add_tunnel(&promoted.id, &b.id, relation, Some("promoted source"));
                                report.promoted_global += 1;
                                report.created_tunnels += 2;
                            }
                        }
                    }
                }
            }
        }

        // 3.5 Auto-link semantic constellations within each wing for Obsidian Galaxy Graph
        for w in &wings {
            let cards = self.list_memories(Some(w), None, Some(MemoryStatus::Active), 120)?;
            let mut links_per_card: HashMap<String, usize> = HashMap::new();
            for i in 0..cards.len() {
                if *links_per_card.get(&cards[i].id).unwrap_or(&0) >= 3 {
                    continue;
                }
                let existing = self.get_tunnels_for(&cards[i].id)?;
                let kw_i: HashSet<String> = cards[i]
                    .keywords
                    .iter()
                    .map(|k| k.trim().to_ascii_lowercase())
                    .filter(|k| k.chars().count() >= 2)
                    .collect();
                for j in (i + 1)..cards.len() {
                    if *links_per_card.get(&cards[i].id).unwrap_or(&0) >= 3 {
                        break;
                    }
                    if *links_per_card.get(&cards[j].id).unwrap_or(&0) >= 3 {
                        continue;
                    }
                    let already_linked = existing.iter().any(|t| {
                        (t.from_memory_id == cards[i].id && t.to_memory_id == cards[j].id)
                            || (t.from_memory_id == cards[j].id && t.to_memory_id == cards[i].id)
                    });
                    if already_linked {
                        continue;
                    }
                    let kw_j: HashSet<String> = cards[j]
                        .keywords
                        .iter()
                        .map(|k| k.trim().to_ascii_lowercase())
                        .filter(|k| k.chars().count() >= 2)
                        .collect();
                    let shared: Vec<String> = kw_i.intersection(&kw_j).cloned().collect();
                    let ta = format!("{} {}", cards[i].title, cards[i].summary);
                    let tb = format!("{} {}", cards[j].title, cards[j].summary);
                    let jac = jaccard_tokens(&ta, &tb);
                    if shared.len() >= 2 || jac >= 0.34 {
                        let note = if !shared.is_empty() {
                            format!("shared: {}", shared.join(", "))
                        } else {
                            "semantic link".to_string()
                        };
                        if self
                            .add_tunnel(&cards[i].id, &cards[j].id, TunnelRelation::Related, Some(&note))
                            .is_ok()
                        {
                            *links_per_card.entry(cards[i].id.clone()).or_insert(0) += 1;
                            *links_per_card.entry(cards[j].id.clone()).or_insert(0) += 1;
                            report.created_tunnels += 1;
                        }
                    }
                }
            }
        }

        // 4. Refresh L1 briefs
        for w in &wings {
            let brief = self.build_l1_brief(w)?;
            self.save_cached_brief(&brief)?;
            report.refreshed_briefs += 1;
        }

        // 4.5 Autonomous self-healing lint (broken/cyclic superseded_by, dangling tunnels, brief budget, expired low-use)
        if let Ok(lint_rep) = self.lint(wing_slug, vault_dir, true) {
            report.lint_issues_fixed = lint_rep.issues_fixed;
        }

        // 5. Sync Markdown Vault if path provided
        if let Some(dir) = vault_dir {
            report.vault_files_written = sync_vault(self, dir)?;
        }

        Ok(report)
    }
}

fn merge_sources(a: &[SourceRef], b: &[SourceRef]) -> Vec<SourceRef> {
    let mut out = a.to_vec();
    for s in b {
        if !out.iter().any(|x| x.kind == s.kind && x.ref_id == s.ref_id) {
            out.push(s.clone());
        }
    }
    out
}

fn has_revision_cue(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    let cues = [
        "改用", "改为", "替代", "取代", "弃用", "废弃", "不再", "重写", "迁移到",
        "instead of", "replace", "replaced", "switch to", "switched to", "deprecated", "supersede",
    ];
    cues.iter().any(|c| lower.contains(c))
}

fn is_noisy_or_stale_card(card: &MemoryCard, now: chrono::DateTime<Utc>) -> bool {
    let title = card.title.trim();
    let summary = card.summary.trim();
    if title.ends_with('?') || title.ends_with('？') || summary.ends_with('?') || summary.ends_with('？') {
        return true;
    }
    if summary.chars().count() < 10 {
        return true;
    }
    let combined = format!("{title} {summary}").to_ascii_lowercase();
    if [
        "also check",
        "maybe. skip;",
        "pcbeta thread",
        "skip; cite as evidence",
    ]
    .iter()
    .any(|p| combined.contains(p))
    {
        return true;
    }

    if card.recall_count == 0 && card.importance < 0.72 {
        let age_days = (now - card.updated_at).num_days();
        if card.hall == Hall::Episodes && age_days >= 14 {
            return true;
        }
        if age_days >= 60 {
            return true;
        }
    }

    false
}

/// Lightweight zero-API heuristic extractor for high-signal engineering lessons/decisions/cases.
/// Supports both explicit markers and natural engineering assertions while strictly blocking reasoning noise.
fn extract_heuristic_candidates(text: &str) -> Vec<(Hall, String, String, Vec<String>)> {
    let mut results = Vec::new();
    let mut seen_halls: HashMap<&'static str, usize> = HashMap::new();

    for raw_line in text.lines() {
        let line = raw_line
            .trim()
            .trim_start_matches(['-', '*', '•', '#', '>', ' ']);
        let line = line.trim().trim_matches('*').trim();
        let char_len = line.chars().count();
        if !(14..=420).contains(&char_len) {
            continue;
        }
        if line.ends_with('?') || line.ends_with('？') {
            continue;
        }
        let lower = line.to_ascii_lowercase();
        if [
            "also check",
            "wait ",
            "maybe",
            "skip;",
            "let me ",
            "let's ",
            "i should ",
            "hmm",
            "okay",
            "at ",
            "error[e",
            "http://",
            "https://",
        ]
        .iter()
        .any(|p| lower.starts_with(p) || lower.contains("maybe. skip;"))
        {
            continue;
        }

        let hall = if contains_any(
            &lower,
            &[
                "踩坑：",
                "踩坑:",
                "避坑：",
                "避坑:",
                "根因：",
                "根因:",
                "教训：",
                "教训:",
                "pitfall:",
                "root cause:",
                "workaround:",
                "gotcha:",
            ],
        ) || (contains_any(
            &lower,
            &[
                "报错", "失败", "崩溃", "失效", "卡死", "阻塞", "占用", "crash", "404", "500",
                "undefined", "cannot read", "panic", "oom", "bug",
            ],
        ) && contains_any(
            &lower,
            &[
                "原因是", "因为", "由于", "导致", "改为", "通过", "解决", "修复", "避免",
                "fixed by", "resolved by", "caused by", "due to", "workaround",
            ],
        )) {
            Some(Hall::Pitfalls)
        } else if contains_any(
            &lower,
            &[
                "优秀案例：",
                "优秀案例:",
                "最佳实践：",
                "最佳实践:",
                "golden case:",
                "best practice:",
                "reusable pattern:",
            ],
        ) || (contains_any(
            &lower,
            &[
                "实测有效", "稳定运行", "复用方案", "推荐方案", "零开销", "works reliably",
                "validated pattern", "clean solution", "benchmark", "zero-cost",
            ],
        ) && contains_any(
            &lower,
            &["采用", "使用", "通过", "改为", "实现", "pattern", "using", "via"],
        )) {
            Some(Hall::GoldenCases)
        } else if contains_any(
            &lower,
            &[
                "架构决定：",
                "架构决定:",
                "最终决定：",
                "最终决定:",
                "选型：",
                "选型:",
                "decision:",
                "architecture decision:",
                "架构选型",
                "最终采用",
                "统一使用",
                "决定使用",
                "迁移到",
                "switched to",
                "chosen over",
            ],
        ) {
            Some(Hall::Decisions)
        } else if contains_any(
            &lower,
            &[
                "记住：",
                "记住:",
                "偏好：",
                "偏好:",
                "习惯：",
                "习惯:",
                "always prefer:",
                "never modify:",
                "以后都",
                "始终使用",
                "默认使用",
                "不要改动",
                "always use",
                "never touch",
            ],
        ) {
            Some(Hall::Profile)
        } else if contains_any(
            &lower,
            &[
                "一句话：",
                "结论：",
                "总结：",
                "核心结论：",
                "实测：",
                "本机配置：",
                "summary:",
                "conclusion:",
                "tldr:",
            ],
        ) {
            Some(Hall::Atlas)
        } else {
            None
        };

        let Some(h) = hall else { continue };
        let cnt = seen_halls.entry(h.as_str()).or_insert(0);
        if *cnt >= 2 {
            continue;
        }
        *cnt += 1;

        let title = truncate_chars(line, 48);
        let summary = truncate_chars(line, 240);
        let mut kws: Vec<String> = Vec::new();
        for tok in tokenize(line) {
            if tok.chars().count() >= 2 && !kws.contains(&tok) {
                kws.push(tok);
                if kws.len() >= 8 {
                    break;
                }
            }
        }
        results.push((h, title, summary, kws));
    }

    results
}

fn distill_turn_overview(
    user_text: &str,
    assistant_text: &str,
) -> Option<(Hall, String, String, Vec<String>)> {
    if user_text.chars().count() < 6 || assistant_text.chars().count() < 120 {
        return None;
    }
    let user_line = user_text
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty() && !l.starts_with('<'))?;
    let u_lower = user_line.to_ascii_lowercase();
    if [
        "also check",
        "maybe",
        "skip;",
        "the user changed the approval policy",
    ]
    .iter()
    .any(|p| u_lower.starts_with(p))
    {
        return None;
    }

    let mut summary_line: Option<String> = None;
    let mut in_fence = false;
    for raw in assistant_text.lines() {
        let s = raw.trim();
        if s.starts_with("```") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence || s.is_empty() || s.starts_with("|--") || s.starts_with("| ---") {
            continue;
        }
        let cleaned = s
            .trim_start_matches(['#', '>', '-', '*', '|', ' '])
            .replace("**", "");
        let cleaned = cleaned.trim();
        let len = cleaned.chars().count();
        if len >= 20 && !cleaned.ends_with('?') && !cleaned.ends_with('？') {
            if cleaned.contains("一句话") || cleaned.contains("结论") || summary_line.is_none() {
                summary_line = Some(truncate_chars(cleaned, 240));
                if cleaned.contains("一句话") || cleaned.contains("结论") {
                    break;
                }
            }
        }
    }

    let summary = summary_line?;
    let hall = if contains_any(
        assistant_text,
        &["## ", "| ", "结论", "配置", "架构", "对比", "总结", "实测"],
    ) {
        Hall::Atlas
    } else {
        Hall::Episodes
    };
    let title = truncate_chars(user_line.trim_start_matches(['#', '>', '-', ' ']), 60);
    let mut kws = Vec::new();
    for tok in tokenize(&format!("{title} {summary}")) {
        if tok.chars().count() >= 2 && !kws.contains(&tok) {
            kws.push(tok);
            if kws.len() >= 8 {
                break;
            }
        }
    }
    Some((hall, title, summary, kws))
}

fn contains_any(haystack: &str, needles: &[&str]) -> bool {
    needles.iter().any(|n| haystack.contains(n))
}
