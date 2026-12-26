use std::collections::{HashMap, HashSet};

use chrono::Utc;
use rusqlite::params;

use crate::storage::{effective_trust_tier, row_to_memory, sanitize_slug, MemoryStore, GLOBAL_WING};
use crate::tokenizer::{build_fts5_query, cosine_similarity, decode_f32_le, embed_local};
use crate::types::{MemoryCard, MemoryStatus, RecallHit, RecallQuery, Result, ScoreBreakdown};

const RRF_K: f64 = 60.0;

impl MemoryStore {
    /// Hybrid recall combining FTS5 BM25 + vector cosine via RRF, scope weighting,
    /// hall priority, and human-like Ebbinghaus decay + reinforcement.
    pub fn recall(&self, query: &RecallQuery) -> Result<Vec<RecallHit>> {
        let limit = query.limit.unwrap_or(8).clamp(1, 50);
        let include_global = query.include_global.unwrap_or(true);
        let include_superseded = query.include_superseded.unwrap_or(false);
        let min_score = query.min_score.unwrap_or(0.0);

        let target_wing = if query.wing_slug.is_some() || query.cwd.is_some() {
            Some(self.resolve_wing(query.wing_slug.as_deref(), query.cwd.as_deref())?)
        } else {
            None
        };

        let tunnel_neighbors: HashSet<String> = match target_wing.as_deref() {
            Some(w) => self.get_tunnel_neighbor_ids(w)?.into_iter().collect(),
            None => HashSet::new(),
        };

        // 1. Load candidate memories filtered by wing/room/hall/status
        let mut sql = String::from(
            "SELECT m.id, m.wing_slug, m.room_slug, m.hall, m.title, m.summary, m.body, m.keywords_json,
                    m.cause, m.outcome, m.prevention, m.drawer_id, m.source_host, m.session_id,
                    m.status, m.superseded_by, m.confidence, m.importance, m.strength, m.recall_count,
                    m.valid_from, m.valid_until, m.created_at, m.updated_at, m.last_recalled_at,
                    m.trust_tier, m.verified_at, m.stale_after, m.sources_json,
                    v.vec_blob, v.is_external
             FROM memories m
             LEFT JOIN memory_vectors v ON v.memory_id = m.id
             WHERE 1=1",
        );
        let mut bind: Vec<rusqlite::types::Value> = Vec::new();

        if !include_superseded {
            sql.push_str(" AND m.status = 'active'");
        } else {
            sql.push_str(" AND m.status != 'archived'");
        }

        if let Some(h) = query.hall {
            sql.push_str(" AND m.hall = ?");
            bind.push(h.as_str().to_string().into());
        }
        if let Some(r) = query.room_slug.as_deref() {
            sql.push_str(" AND m.room_slug = ?");
            bind.push(sanitize_slug(r).into());
        }

        if let Some(w) = target_wing.as_deref() {
            if include_global && w != GLOBAL_WING {
                if tunnel_neighbors.is_empty() {
                    sql.push_str(" AND m.wing_slug IN (?, ?)");
                    bind.push(w.to_string().into());
                    bind.push(GLOBAL_WING.to_string().into());
                } else {
                    let placeholders = std::iter::repeat("?")
                        .take(tunnel_neighbors.len())
                        .collect::<Vec<_>>()
                        .join(",");
                    sql.push_str(&format!(
                        " AND (m.wing_slug IN (?, ?) OR m.id IN ({placeholders}))"
                    ));
                    bind.push(w.to_string().into());
                    bind.push(GLOBAL_WING.to_string().into());
                    for nid in &tunnel_neighbors {
                        bind.push(nid.clone().into());
                    }
                }
            } else {
                sql.push_str(" AND m.wing_slug = ?");
                bind.push(w.to_string().into());
            }
        }

        let mut stmt = self.conn.prepare(&sql)?;
        let rows = stmt.query_map(rusqlite::params_from_iter(bind), |row| {
            let card = row_to_memory(row)?;
            let blob: Option<Vec<u8>> = row.get(29)?;
            let is_ext: Option<i64> = row.get(30)?;
            Ok((card, blob.map(|b| decode_f32_le(&b)), is_ext.unwrap_or(0) != 0))
        })?;

        let mut candidates: HashMap<String, (MemoryCard, Option<Vec<f32>>, bool)> = HashMap::new();
        for item in rows {
            let (card, vec, ext) = item?;
            candidates.insert(card.id.clone(), (card, vec, ext));
        }

        if candidates.is_empty() {
            return Ok(Vec::new());
        }

        // If query string is empty, return top active memories sorted by importance & recency
        if query.query.trim().is_empty() {
            let now = Utc::now();
            let mut hits: Vec<RecallHit> = candidates
                .into_values()
                .map(|(card, _, _)| {
                    let decay = decay_factor(&card);
                    let trust_factor = effective_trust_tier(&card).recall_weight();
                    let is_stale = card.stale_after.map(|t| now > t).unwrap_or(false);
                    let freshness_factor = if is_stale { 0.72 } else { 1.0 };
                    let score = card.importance
                        * card.hall.recall_weight()
                        * decay
                        * trust_factor
                        * freshness_factor;
                    RecallHit {
                        score,
                        breakdown: ScoreBreakdown {
                            fts_rank: None,
                            vec_rank: None,
                            rrf: 0.0,
                            scope_boost: 1.0,
                            hall_boost: card.hall.recall_weight(),
                            decay_factor: decay,
                            trust_factor,
                            freshness_factor,
                            is_stale,
                            final_score: score,
                        },
                        memory: card,
                    }
                })
                .collect();
            hits.sort_by(|a, b| b.score.total_cmp(&a.score));
            hits.truncate(limit);
            return Ok(hits);
        }

        // 2. FTS5 BM25 ranking
        let mut fts_ranks: HashMap<String, usize> = HashMap::new();
        if let Some(fts_q) = build_fts5_query(&query.query) {
            let mut fts_stmt = self.conn.prepare(
                "SELECT memory_id FROM memories_fts WHERE memories_fts MATCH ?1 ORDER BY bm25(memories_fts) LIMIT 120",
            )?;
            let fts_rows = fts_stmt.query_map(params![fts_q], |r| r.get::<_, String>(0))?;
            let mut rank = 0usize;
            for r in fts_rows {
                let id = r?;
                if candidates.contains_key(&id) {
                    rank += 1;
                    fts_ranks.insert(id, rank);
                }
            }
        }

        // 3. Vector cosine ranking (local deterministic vector or optional external vector)
        let q_vec_local = embed_local(&query.query);
        let q_vec_ext = query.query_embedding.as_ref();

        let mut vec_scored: Vec<(String, f32)> = Vec::with_capacity(candidates.len());
        for (id, (_, vec_opt, is_ext)) in &candidates {
            let sim = match (vec_opt, *is_ext, q_vec_ext) {
                (Some(v), true, Some(qe)) if v.len() == qe.len() => cosine_similarity(qe, v),
                (Some(v), false, _) if v.len() == q_vec_local.len() => {
                    cosine_similarity(&q_vec_local, v)
                }
                _ => 0.0,
            };
            if sim > 0.05 {
                vec_scored.push((id.clone(), sim));
            }
        }
        vec_scored.sort_by(|a, b| b.1.total_cmp(&a.1));
        let mut vec_ranks: HashMap<String, usize> = HashMap::new();
        for (idx, (id, _)) in vec_scored.into_iter().take(120).enumerate() {
            vec_ranks.insert(id, idx + 1);
        }

        // 4. RRF fusion + scope/hall/decay weighting
        let mut hits: Vec<RecallHit> = Vec::new();
        for (id, (card, _, _)) in candidates {
            let fts_r = fts_ranks.get(&id).copied();
            let vec_r = vec_ranks.get(&id).copied();
            if fts_r.is_none() && vec_r.is_none() {
                continue;
            }

            let mut rrf = 0.0;
            if let Some(r) = fts_r {
                rrf += 1.2 / (RRF_K + r as f64);
            }
            if let Some(r) = vec_r {
                rrf += 1.0 / (RRF_K + r as f64);
            }

            let scope_boost = match target_wing.as_deref() {
                Some(w) if card.wing_slug == w => 1.35,
                Some(_) if tunnel_neighbors.contains(&card.id) => 1.18,
                Some(_) if card.wing_slug == GLOBAL_WING => 1.05,
                _ => 1.0,
            };

            let hall_boost = card.hall.recall_weight();
            let decay = decay_factor(&card);
            let trust_factor = effective_trust_tier(&card).recall_weight();
            let now = Utc::now();
            let is_stale = card.stale_after.map(|t| now > t).unwrap_or(false);
            let freshness_factor = if is_stale { 0.72 } else { 1.0 };
            let status_factor = if card.status == MemoryStatus::Superseded {
                0.55
            } else {
                1.0
            };
            let importance_factor = 0.75 + 0.35 * card.importance;
            let final_score = rrf
                * 100.0
                * scope_boost
                * hall_boost
                * decay
                * trust_factor
                * freshness_factor
                * status_factor
                * importance_factor;

            if final_score >= min_score {
                hits.push(RecallHit {
                    score: final_score,
                    breakdown: ScoreBreakdown {
                        fts_rank: fts_r,
                        vec_rank: vec_r,
                        rrf,
                        scope_boost,
                        hall_boost,
                        decay_factor: decay,
                        trust_factor,
                        freshness_factor,
                        is_stale,
                        final_score,
                    },
                    memory: card,
                });
            }
        }

        hits.sort_by(|a, b| b.score.total_cmp(&a.score));
        hits.truncate(limit);
        Ok(hits)
    }
}

pub(crate) fn decay_factor(card: &MemoryCard) -> f64 {
    let now = Utc::now();
    let ref_time = card.last_recalled_at.unwrap_or(card.updated_at);
    let age_days = (now - ref_time).num_hours().max(0) as f64 / 24.0;
    let base_hl = card.hall.base_half_life_days();
    let reinforcement = 1.0 + 0.35 * (1.0 + card.recall_count as f64).ln();
    let eff_hl = (base_hl * reinforcement * card.strength.max(0.25)).max(7.0);
    0.5_f64.powf(age_days / eff_hl).clamp(0.15, 1.0)
}
