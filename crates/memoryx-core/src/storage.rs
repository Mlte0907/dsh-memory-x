use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use chrono::{DateTime, Duration, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::tokenizer::{decode_f32_le, embed_local, encode_f32_le, l2_normalize, tokenize_for_fts};
use crate::types::{
    BrainAnalytics, BrainStats, DailyActivity, Drawer, Hall, HallBreakdown, HealthBreakdown,
    MemoryCard, MemoryStatus, MemoryXError, ProjectBrief, Result, Room, SaveMemoryInput, Tunnel,
    TunnelRelation, Wing, WingBreakdown,
};

pub const GLOBAL_WING: &str = "global";
pub const DEFAULT_ROOM: &str = "general";

pub struct MemoryStore {
    pub(crate) conn: Connection,
}

impl MemoryStore {
    pub fn open(db_path: impl AsRef<Path>) -> Result<Self> {
        let path = db_path.as_ref();
        if let Some(parent) = path.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)?;
            }
        }
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        conn.pragma_update(None, "busy_timeout", 5000)?;
        let mut store = Self { conn };
        store.init_schema()?;
        Ok(store)
    }

    pub fn open_in_memory() -> Result<Self> {
        let conn = Connection::open_in_memory()?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        let mut store = Self { conn };
        store.init_schema()?;
        Ok(store)
    }

    fn init_schema(&mut self) -> Result<()> {
        self.conn.execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS wings (
                slug TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                repo_remote TEXT,
                root_path TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rooms (
                wing_slug TEXT NOT NULL,
                slug TEXT NOT NULL,
                description TEXT,
                created_at TEXT NOT NULL,
                PRIMARY KEY (wing_slug, slug),
                FOREIGN KEY (wing_slug) REFERENCES wings(slug) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS drawers (
                id TEXT PRIMARY KEY,
                wing_slug TEXT NOT NULL,
                room_slug TEXT NOT NULL,
                session_id TEXT,
                source_host TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                content_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE (wing_slug, content_hash),
                FOREIGN KEY (wing_slug) REFERENCES wings(slug) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS memories (
                id TEXT PRIMARY KEY,
                wing_slug TEXT NOT NULL,
                room_slug TEXT NOT NULL,
                hall TEXT NOT NULL,
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                body TEXT NOT NULL,
                keywords_json TEXT NOT NULL,
                cause TEXT,
                outcome TEXT,
                prevention TEXT,
                drawer_id TEXT,
                source_host TEXT NOT NULL,
                session_id TEXT,
                status TEXT NOT NULL DEFAULT 'active',
                superseded_by TEXT,
                confidence REAL NOT NULL DEFAULT 0.8,
                importance REAL NOT NULL DEFAULT 0.7,
                strength REAL NOT NULL DEFAULT 1.0,
                recall_count INTEGER NOT NULL DEFAULT 0,
                valid_from TEXT NOT NULL,
                valid_until TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                last_recalled_at TEXT,
                FOREIGN KEY (wing_slug) REFERENCES wings(slug) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_memories_wing_hall_status
                ON memories (wing_slug, hall, status, updated_at DESC);

            CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
                memory_id UNINDEXED,
                wing_slug UNINDEXED,
                hall UNINDEXED,
                tokens
            );

            CREATE TABLE IF NOT EXISTS memory_vectors (
                memory_id TEXT PRIMARY KEY,
                dims INTEGER NOT NULL,
                vec_blob BLOB NOT NULL,
                is_external INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS tunnels (
                id TEXT PRIMARY KEY,
                from_memory_id TEXT NOT NULL,
                to_memory_id TEXT NOT NULL,
                relation TEXT NOT NULL,
                note TEXT,
                created_at TEXT NOT NULL,
                UNIQUE (from_memory_id, to_memory_id, relation),
                FOREIGN KEY (from_memory_id) REFERENCES memories(id) ON DELETE CASCADE,
                FOREIGN KEY (to_memory_id) REFERENCES memories(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS project_briefs (
                wing_slug TEXT PRIMARY KEY,
                brief_markdown TEXT NOT NULL,
                est_tokens INTEGER NOT NULL,
                stale INTEGER NOT NULL DEFAULT 1,
                generated_at TEXT NOT NULL,
                FOREIGN KEY (wing_slug) REFERENCES wings(slug) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS token_savings_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                wing_slug TEXT NOT NULL,
                event_kind TEXT NOT NULL,
                est_tokens_saved INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS session_working_memories (
                session_id TEXT NOT NULL,
                memory_id TEXT NOT NULL,
                action TEXT NOT NULL,
                created_at TEXT NOT NULL,
                PRIMARY KEY (session_id, memory_id, action)
            );
            "#,
        )?;

        self.ensure_wing(GLOBAL_WING, "Global Brain", None, None)?;
        self.ensure_room(GLOBAL_WING, DEFAULT_ROOM, Some("Cross-project principles and preferences"))?;
        Ok(())
    }

    pub fn ensure_wing(
        &self,
        slug: &str,
        name: &str,
        repo_remote: Option<&str>,
        root_path: Option<&str>,
    ) -> Result<Wing> {
        let slug_norm = sanitize_slug(slug);
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            r#"
            INSERT INTO wings (slug, name, repo_remote, root_path, created_at, updated_at)
            VALUES (?1, ?2, ?3, ?4, ?5, ?5)
            ON CONFLICT(slug) DO UPDATE SET
                repo_remote = COALESCE(excluded.repo_remote, wings.repo_remote),
                root_path = COALESCE(excluded.root_path, wings.root_path),
                updated_at = excluded.updated_at
            "#,
            params![slug_norm, name, repo_remote, root_path, now],
        )?;
        self.ensure_room(&slug_norm, DEFAULT_ROOM, None)?;
        self.get_wing(&slug_norm)?
            .ok_or_else(|| MemoryXError::NotFound(format!("wing {slug_norm}")))
    }

    pub fn ensure_room(
        &self,
        wing_slug: &str,
        room_slug: &str,
        description: Option<&str>,
    ) -> Result<Room> {
        let wing_norm = sanitize_slug(wing_slug);
        let room_norm = sanitize_slug(room_slug);
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            r#"
            INSERT INTO rooms (wing_slug, slug, description, created_at)
            VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(wing_slug, slug) DO UPDATE SET
                description = COALESCE(excluded.description, rooms.description)
            "#,
            params![wing_norm, room_norm, description, now],
        )?;
        Ok(Room {
            wing_slug: wing_norm,
            slug: room_norm,
            description: description.map(ToOwned::to_owned),
            created_at: parse_dt(&now),
        })
    }

    pub fn get_wing(&self, slug: &str) -> Result<Option<Wing>> {
        let slug_norm = sanitize_slug(slug);
        self.conn
            .query_row(
                "SELECT slug, name, repo_remote, root_path, created_at, updated_at FROM wings WHERE slug = ?1",
                params![slug_norm],
                |row| {
                    Ok(Wing {
                        slug: row.get(0)?,
                        name: row.get(1)?,
                        repo_remote: row.get(2)?,
                        root_path: row.get(3)?,
                        created_at: parse_dt(&row.get::<_, String>(4)?),
                        updated_at: parse_dt(&row.get::<_, String>(5)?),
                    })
                },
            )
            .optional()
            .map_err(Into::into)
    }

    pub fn list_wings(&self) -> Result<Vec<Wing>> {
        let mut stmt = self.conn.prepare(
            "SELECT slug, name, repo_remote, root_path, created_at, updated_at FROM wings ORDER BY CASE WHEN slug = 'global' THEN 0 ELSE 1 END, updated_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(Wing {
                slug: row.get(0)?,
                name: row.get(1)?,
                repo_remote: row.get(2)?,
                root_path: row.get(3)?,
                created_at: parse_dt(&row.get::<_, String>(4)?),
                updated_at: parse_dt(&row.get::<_, String>(5)?),
            })
        })?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    pub fn list_rooms(&self, wing_slug: &str) -> Result<Vec<Room>> {
        let wing_norm = sanitize_slug(wing_slug);
        let mut stmt = self.conn.prepare(
            "SELECT wing_slug, slug, description, created_at FROM rooms WHERE wing_slug = ?1 ORDER BY slug ASC",
        )?;
        let rows = stmt.query_map(params![wing_norm], |row| {
            Ok(Room {
                wing_slug: row.get(0)?,
                slug: row.get(1)?,
                description: row.get(2)?,
                created_at: parse_dt(&row.get::<_, String>(3)?),
            })
        })?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    /// Resolve (or auto-create) a Wing from a workspace path.
    pub fn resolve_wing(&self, explicit_wing: Option<&str>, cwd: Option<&str>) -> Result<String> {
        if let Some(w) = explicit_wing {
            let trimmed = w.trim();
            if !trimmed.is_empty() {
                let slug = sanitize_slug(trimmed);
                if self.get_wing(&slug)?.is_none() {
                    self.ensure_wing(&slug, trimmed, None, cwd)?;
                }
                return Ok(slug);
            }
        }
        if let Some(dir) = cwd {
            let trimmed = dir.trim();
            if !trimmed.is_empty() {
                let (slug, name, remote, root) = detect_project_identity(Path::new(trimmed));
                self.ensure_wing(&slug, &name, remote.as_deref(), Some(&root))?;
                return Ok(slug);
            }
        }
        Ok(GLOBAL_WING.to_string())
    }

    /// Append an immutable L3 verbatim drawer (deduplicated per wing by SHA-256).
    pub fn append_drawer(
        &self,
        wing_slug: &str,
        room_slug: Option<&str>,
        session_id: Option<&str>,
        source_host: &str,
        role: &str,
        content: &str,
    ) -> Result<Drawer> {
        let wing = sanitize_slug(wing_slug);
        let room = sanitize_slug(room_slug.unwrap_or(DEFAULT_ROOM));
        if self.get_wing(&wing)?.is_none() {
            self.ensure_wing(&wing, &wing, None, None)?;
        }
        self.ensure_room(&wing, &room, None)?;

        let normalized = content.trim();
        let mut hasher = Sha256::new();
        hasher.update(role.as_bytes());
        hasher.update(b"\n");
        hasher.update(normalized.as_bytes());
        let content_hash = format!("{:x}", hasher.finalize());

        if let Some(existing) = self
            .conn
            .query_row(
                "SELECT id, wing_slug, room_slug, session_id, source_host, role, content, content_hash, created_at FROM drawers WHERE wing_slug = ?1 AND content_hash = ?2",
                params![wing, content_hash],
                row_to_drawer,
            )
            .optional()?
        {
            return Ok(existing);
        }

        let id = format!("drw_{}", Uuid::new_v4().simple());
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            r#"
            INSERT INTO drawers (id, wing_slug, room_slug, session_id, source_host, role, content, content_hash, created_at)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            "#,
            params![id, wing, room, session_id, source_host, role, normalized, content_hash, now],
        )?;

        Ok(Drawer {
            id,
            wing_slug: wing,
            room_slug: room,
            session_id: session_id.map(ToOwned::to_owned),
            source_host: source_host.to_string(),
            role: role.to_string(),
            content: normalized.to_string(),
            content_hash,
            created_at: parse_dt(&now),
        })
    }

    pub fn get_drawer(&self, id: &str) -> Result<Option<Drawer>> {
        self.conn
            .query_row(
                "SELECT id, wing_slug, room_slug, session_id, source_host, role, content, content_hash, created_at FROM drawers WHERE id = ?1",
                params![id],
                row_to_drawer,
            )
            .optional()
            .map_err(Into::into)
    }

    pub fn list_session_drawers(&self, session_id: &str, limit: usize) -> Result<Vec<Drawer>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, wing_slug, room_slug, session_id, source_host, role, content, content_hash, created_at FROM drawers WHERE session_id = ?1 ORDER BY created_at DESC LIMIT ?2",
        )?;
        let rows = stmt.query_map(params![session_id, limit as i64], row_to_drawer)?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    /// Save a structured L2 memory card and update FTS5 + vector index.
    pub fn save_memory(&self, input: SaveMemoryInput) -> Result<MemoryCard> {
        let wing_slug = self.resolve_wing(input.wing_slug.as_deref(), input.cwd.as_deref())?;
        let room_slug = sanitize_slug(input.room_slug.as_deref().unwrap_or(DEFAULT_ROOM));
        self.ensure_room(&wing_slug, &room_slug, None)?;

        let title = input.title.trim().to_string();
        let summary = input.summary.trim().to_string();
        if title.is_empty() || summary.is_empty() {
            return Err(MemoryXError::InvalidArg(
                "title and summary must not be empty".to_string(),
            ));
        }

        let body = input
            .body
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&summary)
            .to_string();

        let keywords = input.keywords.unwrap_or_default();
        let keywords_json = serde_json::to_string(&keywords)?;
        let source_host = input
            .source_host
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("memoryx")
            .to_string();
        let importance = input.importance.unwrap_or(0.75).clamp(0.1, 1.0);
        let confidence = input.confidence.unwrap_or(0.85).clamp(0.1, 1.0);

        let id = format!("mem_{}", Uuid::new_v4().simple());
        let now = Utc::now().to_rfc3339();

        self.conn.execute(
            r#"
            INSERT INTO memories (
                id, wing_slug, room_slug, hall, title, summary, body, keywords_json,
                cause, outcome, prevention, drawer_id, source_host, session_id,
                status, superseded_by, confidence, importance, strength, recall_count,
                valid_from, valid_until, created_at, updated_at, last_recalled_at
            ) VALUES (
                ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
                ?9, ?10, ?11, ?12, ?13, ?14,
                'active', NULL, ?15, ?16, 1.0, 0,
                ?17, NULL, ?17, ?17, NULL
            )
            "#,
            params![
                id,
                wing_slug,
                room_slug,
                input.hall.as_str(),
                title,
                summary,
                body,
                keywords_json,
                input.cause,
                input.outcome,
                input.prevention,
                input.drawer_id,
                source_host,
                input.session_id,
                confidence,
                importance,
                now,
            ],
        )?;

        let index_text = [
            title.as_str(),
            summary.as_str(),
            body.as_str(),
            &keywords.join(" "),
            input.cause.as_deref().unwrap_or(""),
            input.outcome.as_deref().unwrap_or(""),
            input.prevention.as_deref().unwrap_or(""),
        ]
        .join("\n");

        let fts_tokens = tokenize_for_fts(&index_text);
        self.conn.execute(
            "INSERT INTO memories_fts (memory_id, wing_slug, hall, tokens) VALUES (?1, ?2, ?3, ?4)",
            params![id, wing_slug, input.hall.as_str(), fts_tokens],
        )?;

        let (vec, is_ext) = match input.external_embedding {
            Some(mut v) if !v.is_empty() => {
                l2_normalize(&mut v);
                (v, 1)
            }
            _ => (embed_local(&index_text), 0),
        };
        let blob = encode_f32_le(&vec);
        self.conn.execute(
            "INSERT INTO memory_vectors (memory_id, dims, vec_blob, is_external) VALUES (?1, ?2, ?3, ?4)",
            params![id, vec.len() as i64, blob, is_ext],
        )?;

        if let Some(old_id) = input.supersedes_id.as_deref() {
            if !old_id.trim().is_empty() && old_id != id {
                let _ = self.supersede_memory(old_id, &id, Some("replaced by newer memory"));
            }
        }

        if let Some(sid) = input.session_id.as_deref() {
            let _ = self.record_session_memory(sid, &id, "written");
        }

        self.mark_brief_stale(&wing_slug)?;

        self.get_memory(&id)?
            .ok_or_else(|| MemoryXError::NotFound(id))
    }

    pub fn get_memory(&self, id: &str) -> Result<Option<MemoryCard>> {
        self.conn
            .query_row(
                "SELECT id, wing_slug, room_slug, hall, title, summary, body, keywords_json, cause, outcome, prevention, drawer_id, source_host, session_id, status, superseded_by, confidence, importance, strength, recall_count, valid_from, valid_until, created_at, updated_at, last_recalled_at FROM memories WHERE id = ?1",
                params![id],
                row_to_memory,
            )
            .optional()
            .map_err(Into::into)
    }

    pub fn list_memories(
        &self,
        wing_slug: Option<&str>,
        hall: Option<Hall>,
        status: Option<MemoryStatus>,
        limit: usize,
    ) -> Result<Vec<MemoryCard>> {
        let mut sql = String::from(
            "SELECT id, wing_slug, room_slug, hall, title, summary, body, keywords_json, cause, outcome, prevention, drawer_id, source_host, session_id, status, superseded_by, confidence, importance, strength, recall_count, valid_from, valid_until, created_at, updated_at, last_recalled_at FROM memories WHERE 1=1",
        );
        let mut bind: Vec<rusqlite::types::Value> = Vec::new();
        if let Some(w) = wing_slug {
            sql.push_str(" AND wing_slug = ?");
            bind.push(sanitize_slug(w).into());
        }
        if let Some(h) = hall {
            sql.push_str(" AND hall = ?");
            bind.push(h.as_str().to_string().into());
        }
        if let Some(st) = status {
            sql.push_str(" AND status = ?");
            bind.push(st.as_str().to_string().into());
        }
        sql.push_str(" ORDER BY updated_at DESC LIMIT ?");
        bind.push((limit as i64).into());

        let mut stmt = self.conn.prepare(&sql)?;
        let rows = stmt.query_map(rusqlite::params_from_iter(bind), row_to_memory)?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    pub fn supersede_memory(&self, old_id: &str, new_id: &str, note: Option<&str>) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        let changed = self.conn.execute(
            "UPDATE memories SET status = 'superseded', superseded_by = ?2, valid_until = ?3, updated_at = ?3 WHERE id = ?1",
            params![old_id, new_id, now],
        )?;
        if changed > 0 {
            let _ = self.add_tunnel(new_id, old_id, TunnelRelation::Supersedes, note);
        }
        Ok(())
    }

    pub fn archive_memory(&self, id: &str) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        let wing: Option<String> = self
            .conn
            .query_row("SELECT wing_slug FROM memories WHERE id = ?1", params![id], |r| r.get(0))
            .optional()?;
        self.conn.execute(
            "UPDATE memories SET status = 'archived', valid_until = ?2, updated_at = ?2 WHERE id = ?1",
            params![id, now],
        )?;
        if let Some(w) = wing {
            let _ = self.mark_brief_stale(&w);
        }
        Ok(())
    }

    pub fn delete_memory(&self, id: &str) -> Result<bool> {
        let wing: Option<String> = self
            .conn
            .query_row("SELECT wing_slug FROM memories WHERE id = ?1", params![id], |r| r.get(0))
            .optional()?;
        let Some(wing_slug) = wing else {
            return Ok(false);
        };
        self.conn.execute("DELETE FROM memories_fts WHERE memory_id = ?1", params![id])?;
        self.conn.execute("DELETE FROM memory_vectors WHERE memory_id = ?1", params![id])?;
        self.conn.execute(
            "DELETE FROM session_working_memories WHERE memory_id = ?1",
            params![id],
        )?;
        let changed = self.conn.execute("DELETE FROM memories WHERE id = ?1", params![id])?;
        if changed > 0 {
            let _ = self.mark_brief_stale(&wing_slug);
        }
        Ok(changed > 0)
    }

    pub fn update_memory_strength_and_keywords(
        &self,
        id: &str,
        new_strength: f64,
        new_recall_count: i64,
        new_keywords: &[String],
    ) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        let kw_json = serde_json::to_string(new_keywords)?;
        self.conn.execute(
            "UPDATE memories SET strength = ?2, recall_count = ?3, keywords_json = ?4, updated_at = ?5 WHERE id = ?1",
            params![id, new_strength.clamp(0.2, 5.0), new_recall_count, kw_json, now],
        )?;
        Ok(())
    }

    /// Reinforce recalled memories (Ebbinghaus spacing boost).
    pub fn mark_recalled(&self, ids: &[String], session_id: Option<&str>) -> Result<()> {
        if ids.is_empty() {
            return Ok(());
        }
        let now = Utc::now().to_rfc3339();
        for id in ids {
            self.conn.execute(
                "UPDATE memories SET recall_count = recall_count + 1, strength = MIN(5.0, strength + 0.15), last_recalled_at = ?2 WHERE id = ?1",
                params![id, now],
            )?;
            if let Some(sid) = session_id {
                let _ = self.record_session_memory(sid, id, "recalled");
            }
        }
        Ok(())
    }

    pub fn record_session_memory(&self, session_id: &str, memory_id: &str, action: &str) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "INSERT OR IGNORE INTO session_working_memories (session_id, memory_id, action, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![session_id, memory_id, action, now],
        )?;
        Ok(())
    }

    pub fn get_session_working_memories(&self, session_id: &str, limit: usize) -> Result<Vec<MemoryCard>> {
        let mut stmt = self.conn.prepare(
            r#"
            SELECT m.id, m.wing_slug, m.room_slug, m.hall, m.title, m.summary, m.body, m.keywords_json,
                   m.cause, m.outcome, m.prevention, m.drawer_id, m.source_host, m.session_id,
                   m.status, m.superseded_by, m.confidence, m.importance, m.strength, m.recall_count,
                   m.valid_from, m.valid_until, m.created_at, m.updated_at, m.last_recalled_at
            FROM session_working_memories sw
            JOIN memories m ON m.id = sw.memory_id
            WHERE sw.session_id = ?1 AND m.status = 'active'
            GROUP BY m.id
            ORDER BY MAX(sw.created_at) DESC
            LIMIT ?2
            "#,
        )?;
        let rows = stmt.query_map(params![session_id, limit as i64], row_to_memory)?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    pub fn add_tunnel(
        &self,
        from_memory_id: &str,
        to_memory_id: &str,
        relation: TunnelRelation,
        note: Option<&str>,
    ) -> Result<Tunnel> {
        if from_memory_id == to_memory_id {
            return Err(MemoryXError::InvalidArg(
                "cannot link memory to itself".to_string(),
            ));
        }
        if let Some(existing) = self
            .conn
            .query_row(
                "SELECT id, from_memory_id, to_memory_id, relation, note, created_at FROM tunnels WHERE from_memory_id = ?1 AND to_memory_id = ?2 AND relation = ?3",
                params![from_memory_id, to_memory_id, relation.as_str()],
                row_to_tunnel,
            )
            .optional()?
        {
            return Ok(existing);
        }

        let id = format!("tun_{}", Uuid::new_v4().simple());
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "INSERT INTO tunnels (id, from_memory_id, to_memory_id, relation, note, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![id, from_memory_id, to_memory_id, relation.as_str(), note, now],
        )?;
        Ok(Tunnel {
            id,
            from_memory_id: from_memory_id.to_string(),
            to_memory_id: to_memory_id.to_string(),
            relation,
            note: note.map(ToOwned::to_owned),
            created_at: parse_dt(&now),
        })
    }

    pub fn get_tunnels_for(&self, memory_id: &str) -> Result<Vec<Tunnel>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, from_memory_id, to_memory_id, relation, note, created_at FROM tunnels WHERE from_memory_id = ?1 OR to_memory_id = ?1 ORDER BY created_at DESC",
        )?;
        let rows = stmt.query_map(params![memory_id], row_to_tunnel)?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    pub fn get_tunnel_neighbor_ids(&self, wing_slug: &str) -> Result<Vec<String>> {
        let mut stmt = self.conn.prepare(
            r#"
            SELECT DISTINCT CASE WHEN m1.wing_slug = ?1 THEN t.to_memory_id ELSE t.from_memory_id END AS other_id
            FROM tunnels t
            JOIN memories m1 ON m1.id = t.from_memory_id
            JOIN memories m2 ON m2.id = t.to_memory_id
            WHERE (m1.wing_slug = ?1 OR m2.wing_slug = ?1)
              AND t.relation != 'supersedes'
            "#,
        )?;
        let rows = stmt.query_map(params![sanitize_slug(wing_slug)], |r| r.get::<_, String>(0))?;
        rows.collect::<std::result::Result<Vec<_>, _>>()
            .map_err(Into::into)
    }

    pub fn get_vector(&self, memory_id: &str) -> Result<Option<(Vec<f32>, bool)>> {
        self.conn
            .query_row(
                "SELECT vec_blob, is_external FROM memory_vectors WHERE memory_id = ?1",
                params![memory_id],
                |row| {
                    let blob: Vec<u8> = row.get(0)?;
                    let ext: i64 = row.get(1)?;
                    Ok((decode_f32_le(&blob), ext != 0))
                },
            )
            .optional()
            .map_err(Into::into)
    }

    pub fn mark_brief_stale(&self, wing_slug: &str) -> Result<()> {
        self.conn.execute(
            "UPDATE project_briefs SET stale = 1 WHERE wing_slug = ?1",
            params![sanitize_slug(wing_slug)],
        )?;
        Ok(())
    }

    pub fn get_cached_brief(&self, wing_slug: &str) -> Result<Option<(ProjectBrief, bool)>> {
        self.conn
            .query_row(
                "SELECT wing_slug, brief_markdown, est_tokens, stale, generated_at FROM project_briefs WHERE wing_slug = ?1",
                params![sanitize_slug(wing_slug)],
                |row| {
                    Ok((
                        ProjectBrief {
                            wing_slug: row.get(0)?,
                            brief_markdown: row.get(1)?,
                            est_tokens: row.get::<_, i64>(2)? as usize,
                            generated_at: parse_dt(&row.get::<_, String>(4)?),
                        },
                        row.get::<_, i64>(3)? != 0,
                    ))
                },
            )
            .optional()
            .map_err(Into::into)
    }

    pub fn save_cached_brief(&self, brief: &ProjectBrief) -> Result<()> {
        self.conn.execute(
            r#"
            INSERT INTO project_briefs (wing_slug, brief_markdown, est_tokens, stale, generated_at)
            VALUES (?1, ?2, ?3, 0, ?4)
            ON CONFLICT(wing_slug) DO UPDATE SET
                brief_markdown = excluded.brief_markdown,
                est_tokens = excluded.est_tokens,
                stale = 0,
                generated_at = excluded.generated_at
            "#,
            params![
                brief.wing_slug,
                brief.brief_markdown,
                brief.est_tokens as i64,
                brief.generated_at.to_rfc3339()
            ],
        )?;
        Ok(())
    }

    pub fn record_token_saving(&self, wing_slug: &str, event_kind: &str, est_tokens_saved: i64) -> Result<()> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "INSERT INTO token_savings_log (wing_slug, event_kind, est_tokens_saved, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![sanitize_slug(wing_slug), event_kind, est_tokens_saved.max(0), now],
        )?;
        Ok(())
    }

    pub fn get_stats(&self) -> Result<BrainStats> {
        let wings_count: i64 = self.conn.query_row("SELECT COUNT(*) FROM wings", [], |r| r.get(0))?;
        let rooms_count: i64 = self.conn.query_row("SELECT COUNT(*) FROM rooms", [], |r| r.get(0))?;
        let drawers_count: i64 = self.conn.query_row("SELECT COUNT(*) FROM drawers", [], |r| r.get(0))?;
        let active_memories_count: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM memories WHERE status = 'active'",
            [],
            |r| r.get(0),
        )?;
        let superseded_memories_count: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM memories WHERE status = 'superseded'",
            [],
            |r| r.get(0),
        )?;
        let archived_memories_count: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM memories WHERE status = 'archived'",
            [],
            |r| r.get(0),
        )?;
        let tunnels_count: i64 = self.conn.query_row("SELECT COUNT(*) FROM tunnels", [], |r| r.get(0))?;
        let total_recalls: i64 = self.conn.query_row(
            "SELECT COALESCE(SUM(recall_count), 0) FROM memories",
            [],
            |r| r.get(0),
        )?;
        let est_tokens_saved: i64 = self.conn.query_row(
            "SELECT COALESCE(SUM(est_tokens_saved), 0) FROM token_savings_log",
            [],
            |r| r.get(0),
        )?;

        let mut stmt = self.conn.prepare(
            "SELECT hall, COUNT(*) FROM memories WHERE status = 'active' GROUP BY hall ORDER BY COUNT(*) DESC",
        )?;
        let hall_counts = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))?
            .collect::<std::result::Result<Vec<_>, _>>()?;

        Ok(BrainStats {
            wings_count,
            rooms_count,
            drawers_count,
            active_memories_count,
            superseded_memories_count,
            archived_memories_count,
            tunnels_count,
            total_recalls,
            est_tokens_saved,
            hall_counts,
        })
    }

    pub fn get_analytics(&self) -> Result<BrainAnalytics> {
        let stats = self.get_stats()?;

        // Build continuous 42-day UTC calendar window ending today.
        let today = Utc::now().date_naive();
        let start_day = today - Duration::days(41);
        let start_iso = format!("{}T00:00:00Z", start_day.format("%Y-%m-%d"));

        let mut mem_by_day: HashMap<String, i64> = HashMap::new();
        let mut stmt_m = self.conn.prepare(
            "SELECT substr(created_at, 1, 10) AS d, COUNT(*) FROM memories WHERE created_at >= ?1 GROUP BY d",
        )?;
        for row in stmt_m.query_map(params![start_iso], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
        })? {
            let (d, c) = row?;
            mem_by_day.insert(d, c);
        }

        let mut drw_by_day: HashMap<String, i64> = HashMap::new();
        let mut stmt_d = self.conn.prepare(
            "SELECT substr(created_at, 1, 10) AS d, COUNT(*) FROM drawers WHERE created_at >= ?1 GROUP BY d",
        )?;
        for row in stmt_d.query_map(params![start_iso], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
        })? {
            let (d, c) = row?;
            drw_by_day.insert(d, c);
        }

        let mut tok_by_day: HashMap<String, i64> = HashMap::new();
        let mut stmt_t = self.conn.prepare(
            "SELECT substr(created_at, 1, 10) AS d, COALESCE(SUM(est_tokens_saved), 0) FROM token_savings_log WHERE created_at >= ?1 GROUP BY d",
        )?;
        for row in stmt_t.query_map(params![start_iso], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
        })? {
            let (d, s) = row?;
            tok_by_day.insert(d, s);
        }

        let mut heatmap_42d = Vec::with_capacity(42);
        for offset in 0..42 {
            let day = (start_day + Duration::days(offset))
                .format("%Y-%m-%d")
                .to_string();
            heatmap_42d.push(DailyActivity {
                new_memories: *mem_by_day.get(&day).unwrap_or(&0),
                new_drawers: *drw_by_day.get(&day).unwrap_or(&0),
                tokens_saved: *tok_by_day.get(&day).unwrap_or(&0),
                date: day,
            });
        }
        let daily_7d = heatmap_42d[heatmap_42d.len().saturating_sub(7)..].to_vec();

        // Hall breakdown across all 6 halls
        let mut hall_map: HashMap<String, (i64, i64, f64)> = HashMap::new();
        let mut stmt_h = self.conn.prepare(
            "SELECT hall, COUNT(*), COALESCE(SUM(recall_count), 0), COALESCE(AVG(strength), 1.0) FROM memories WHERE status = 'active' GROUP BY hall",
        )?;
        for row in stmt_h.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, i64>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, f64>(3)?,
            ))
        })? {
            let (h, c, rec, strg) = row?;
            hall_map.insert(h, (c, rec, strg));
        }

        let total_active = stats.active_memories_count.max(0) as f64;
        let mut hall_breakdown = Vec::with_capacity(Hall::ALL.len());
        for h in Hall::ALL {
            let (count, total_recalls, avg_strength) =
                hall_map.get(h.as_str()).copied().unwrap_or((0, 0, 1.0));
            let percent = if total_active > 0.0 {
                ((count as f64 / total_active) * 1000.0).round() / 10.0
            } else {
                0.0
            };
            hall_breakdown.push(HallBreakdown {
                hall: h.as_str().to_string(),
                label_zh: h.label_zh().to_string(),
                count,
                percent,
                total_recalls,
                avg_strength: (avg_strength * 100.0).round() / 100.0,
            });
        }

        // Wing breakdown
        let mut wing_mem_counts: HashMap<String, i64> = HashMap::new();
        let mut stmt_wm = self
            .conn
            .prepare("SELECT wing_slug, COUNT(*) FROM memories WHERE status = 'active' GROUP BY wing_slug")?;
        for row in stmt_wm.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))? {
            let (w, c) = row?;
            wing_mem_counts.insert(w, c);
        }

        let mut wing_drw_counts: HashMap<String, i64> = HashMap::new();
        let mut stmt_wd = self
            .conn
            .prepare("SELECT wing_slug, COUNT(*) FROM drawers GROUP BY wing_slug")?;
        for row in stmt_wd.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))? {
            let (w, c) = row?;
            wing_drw_counts.insert(w, c);
        }

        let mut wing_tok_counts: HashMap<String, i64> = HashMap::new();
        let mut stmt_wt = self
            .conn
            .prepare("SELECT wing_slug, COALESCE(SUM(est_tokens_saved), 0) FROM token_savings_log GROUP BY wing_slug")?;
        for row in stmt_wt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))? {
            let (w, c) = row?;
            wing_tok_counts.insert(w, c);
        }

        let mut wing_breakdown: Vec<WingBreakdown> = self
            .list_wings()?
            .into_iter()
            .map(|w| WingBreakdown {
                memories_count: *wing_mem_counts.get(&w.slug).unwrap_or(&0),
                drawers_count: *wing_drw_counts.get(&w.slug).unwrap_or(&0),
                tokens_saved: *wing_tok_counts.get(&w.slug).unwrap_or(&0),
                slug: w.slug,
                name: w.name,
            })
            .collect();
        wing_breakdown.sort_by(|a, b| {
            (b.memories_count + b.drawers_count)
                .cmp(&(a.memories_count + a.drawers_count))
                .then_with(|| a.slug.cmp(&b.slug))
        });

        // Top keywords from active cards
        let mut kw_freq: HashMap<String, i64> = HashMap::new();
        let mut stmt_kw = self
            .conn
            .prepare("SELECT keywords_json FROM memories WHERE status = 'active' LIMIT 500")?;
        for row in stmt_kw.query_map([], |r| r.get::<_, String>(0))? {
            let json_s = row?;
            if let Ok(kws) = serde_json::from_str::<Vec<String>>(&json_s) {
                for kw in kws {
                    let norm = kw.trim().to_ascii_lowercase();
                    if norm.chars().count() >= 2 {
                        *kw_freq.entry(norm).or_insert(0) += 1;
                    }
                }
            }
        }
        let mut top_keywords: Vec<(String, i64)> = kw_freq.into_iter().collect();
        top_keywords.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
        top_keywords.truncate(12);

        // Recent tunnels
        let mut stmt_tun = self.conn.prepare(
            "SELECT id, from_memory_id, to_memory_id, relation, note, created_at FROM tunnels ORDER BY created_at DESC LIMIT 10",
        )?;
        let recent_tunnels = stmt_tun
            .query_map([], row_to_tunnel)?
            .collect::<std::result::Result<Vec<_>, _>>()?;

        // Health breakdown
        let active_reinforced: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM memories WHERE status = 'active' AND recall_count > 0",
            [],
            |r| r.get(0),
        )?;
        let active_fresh = (stats.active_memories_count - active_reinforced).max(0);
        let health = HealthBreakdown {
            active_fresh,
            active_reinforced,
            superseded: stats.superseded_memories_count,
            archived: stats.archived_memories_count,
        };

        Ok(BrainAnalytics {
            stats,
            daily_7d,
            heatmap_42d,
            hall_breakdown,
            wing_breakdown,
            top_keywords,
            recent_tunnels,
            health,
        })
    }
}

pub fn sanitize_slug(raw: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in raw.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() {
        DEFAULT_ROOM.to_string()
    } else {
        trimmed
    }
}

/// Detect project wing identity from workspace path without spawning external processes.
pub fn detect_project_identity(cwd: &Path) -> (String, String, Option<String>, String) {
    let mut cur = Some(cwd);
    let mut git_root: Option<PathBuf> = None;
    let mut remote: Option<String> = None;

    for _ in 0..8 {
        let Some(dir) = cur else { break };
        let dot_git = dir.join(".git");
        if dot_git.exists() {
            git_root = Some(dir.to_path_buf());
            let cfg = if dot_git.is_dir() {
                dot_git.join("config")
            } else {
                dot_git
            };
            if let Ok(content) = fs::read_to_string(cfg) {
                remote = extract_git_origin_url(&content);
            }
            break;
        }
        cur = dir.parent();
    }

    let root = git_root.unwrap_or_else(|| cwd.to_path_buf());
    let folder_name = root
        .file_name()
        .and_then(|n| n.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("workspace");

    let repo_name = remote
        .as_deref()
        .and_then(|u| u.trim_end_matches('/').rsplit('/').next())
        .map(|s| s.trim_end_matches(".git"))
        .filter(|s| !s.is_empty())
        .unwrap_or(folder_name);

    let slug = sanitize_slug(repo_name);
    (
        slug,
        repo_name.to_string(),
        remote,
        root.to_string_lossy().to_string(),
    )
}

fn extract_git_origin_url(config: &str) -> Option<String> {
    let mut in_origin = false;
    for line in config.lines() {
        let t = line.trim();
        if t.starts_with('[') {
            in_origin = t.eq_ignore_ascii_case("[remote \"origin\"]");
            continue;
        }
        if in_origin {
            if let Some(rest) = t.strip_prefix("url") {
                if let Some((_, val)) = rest.split_once('=') {
                    let u = val.trim();
                    if !u.is_empty() {
                        return Some(u.to_string());
                    }
                }
            }
        }
    }
    None
}

pub(crate) fn parse_dt(s: &str) -> DateTime<Utc> {
    DateTime::parse_from_rfc3339(s)
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now())
}

pub(crate) fn row_to_drawer(row: &rusqlite::Row<'_>) -> rusqlite::Result<Drawer> {
    Ok(Drawer {
        id: row.get(0)?,
        wing_slug: row.get(1)?,
        room_slug: row.get(2)?,
        session_id: row.get(3)?,
        source_host: row.get(4)?,
        role: row.get(5)?,
        content: row.get(6)?,
        content_hash: row.get(7)?,
        created_at: parse_dt(&row.get::<_, String>(8)?),
    })
}

pub(crate) fn row_to_memory(row: &rusqlite::Row<'_>) -> rusqlite::Result<MemoryCard> {
    let hall_str: String = row.get(3)?;
    let kw_json: String = row.get(7)?;
    let status_str: String = row.get(14)?;
    let valid_until_s: Option<String> = row.get(21)?;
    let last_rec_s: Option<String> = row.get(24)?;

    Ok(MemoryCard {
        id: row.get(0)?,
        wing_slug: row.get(1)?,
        room_slug: row.get(2)?,
        hall: Hall::from_str(&hall_str).unwrap_or(Hall::Episodes),
        title: row.get(4)?,
        summary: row.get(5)?,
        body: row.get(6)?,
        keywords: serde_json::from_str(&kw_json).unwrap_or_default(),
        cause: row.get(8)?,
        outcome: row.get(9)?,
        prevention: row.get(10)?,
        drawer_id: row.get(11)?,
        source_host: row.get(12)?,
        session_id: row.get(13)?,
        status: MemoryStatus::from_str(&status_str).unwrap_or(MemoryStatus::Active),
        superseded_by: row.get(15)?,
        confidence: row.get(16)?,
        importance: row.get(17)?,
        strength: row.get(18)?,
        recall_count: row.get(19)?,
        valid_from: parse_dt(&row.get::<_, String>(20)?),
        valid_until: valid_until_s.as_deref().map(parse_dt),
        created_at: parse_dt(&row.get::<_, String>(22)?),
        updated_at: parse_dt(&row.get::<_, String>(23)?),
        last_recalled_at: last_rec_s.as_deref().map(parse_dt),
    })
}

fn row_to_tunnel(row: &rusqlite::Row<'_>) -> rusqlite::Result<Tunnel> {
    let rel_str: String = row.get(3)?;
    Ok(Tunnel {
        id: row.get(0)?,
        from_memory_id: row.get(1)?,
        to_memory_id: row.get(2)?,
        relation: TunnelRelation::from_str(&rel_str).unwrap_or(TunnelRelation::Related),
        note: row.get(4)?,
        created_at: parse_dt(&row.get::<_, String>(5)?),
    })
}
