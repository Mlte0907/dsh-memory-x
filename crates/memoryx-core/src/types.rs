use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum MemoryXError {
    #[error("database error: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("serialization error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("invalid argument: {0}")]
    InvalidArg(String),
    #[error("not found: {0}")]
    NotFound(String),
    #[error("code sandbox error: {0}")]
    Sandbox(String),
}

pub type Result<T> = std::result::Result<T, MemoryXError>;

/// Cognitive halls inside a MemoryX Palace wing.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Hall {
    Atlas,
    Decisions,
    Pitfalls,
    GoldenCases,
    Profile,
    Episodes,
}

impl Hall {
    pub const ALL: [Hall; 6] = [
        Hall::Atlas,
        Hall::Decisions,
        Hall::Pitfalls,
        Hall::GoldenCases,
        Hall::Profile,
        Hall::Episodes,
    ];

    pub fn as_str(&self) -> &'static str {
        match self {
            Hall::Atlas => "atlas",
            Hall::Decisions => "decisions",
            Hall::Pitfalls => "pitfalls",
            Hall::GoldenCases => "golden_cases",
            Hall::Profile => "profile",
            Hall::Episodes => "episodes",
        }
    }

    pub fn label_zh(&self) -> &'static str {
        match self {
            Hall::Atlas => "项目全景",
            Hall::Decisions => "核心决策",
            Hall::Pitfalls => "踩坑档案",
            Hall::GoldenCases => "优秀案例",
            Hall::Profile => "偏好与规范",
            Hall::Episodes => "会话片段",
        }
    }

    pub fn from_str(s: &str) -> Result<Self> {
        match s.trim().to_ascii_lowercase().as_str() {
            "atlas" => Ok(Hall::Atlas),
            "decisions" | "decision" => Ok(Hall::Decisions),
            "pitfalls" | "pitfall" | "lessons" | "lesson" => Ok(Hall::Pitfalls),
            "golden_cases" | "golden" | "cases" | "case" => Ok(Hall::GoldenCases),
            "profile" | "preferences" | "rules" => Ok(Hall::Profile),
            "episodes" | "episode" => Ok(Hall::Episodes),
            other => Err(MemoryXError::InvalidArg(format!("unknown hall: {other}"))),
        }
    }

    /// Priority weight during recall ranking.
    pub fn recall_weight(&self) -> f64 {
        match self {
            Hall::Pitfalls => 1.18,
            Hall::GoldenCases => 1.15,
            Hall::Decisions => 1.12,
            Hall::Atlas => 1.08,
            Hall::Profile => 1.05,
            Hall::Episodes => 0.85,
        }
    }

    /// Base Ebbinghaus half-life in days before recall reinforcement.
    pub fn base_half_life_days(&self) -> f64 {
        match self {
            Hall::Profile => 365.0,
            Hall::Atlas => 180.0,
            Hall::GoldenCases => 180.0,
            Hall::Pitfalls => 150.0,
            Hall::Decisions => 120.0,
            Hall::Episodes => 30.0,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MemoryStatus {
    Active,
    Superseded,
    Archived,
}

impl MemoryStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            MemoryStatus::Active => "active",
            MemoryStatus::Superseded => "superseded",
            MemoryStatus::Archived => "archived",
        }
    }

    pub fn from_str(s: &str) -> Result<Self> {
        match s.trim().to_ascii_lowercase().as_str() {
            "active" => Ok(MemoryStatus::Active),
            "superseded" => Ok(MemoryStatus::Superseded),
            "archived" => Ok(MemoryStatus::Archived),
            other => Err(MemoryXError::InvalidArg(format!("unknown status: {other}"))),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TunnelRelation {
    Supersedes,
    SimilarPitfall,
    ReusablePattern,
    Related,
}

impl TunnelRelation {
    pub fn as_str(&self) -> &'static str {
        match self {
            TunnelRelation::Supersedes => "supersedes",
            TunnelRelation::SimilarPitfall => "similar_pitfall",
            TunnelRelation::ReusablePattern => "reusable_pattern",
            TunnelRelation::Related => "related",
        }
    }

    pub fn from_str(s: &str) -> Result<Self> {
        match s.trim().to_ascii_lowercase().as_str() {
            "supersedes" => Ok(TunnelRelation::Supersedes),
            "similar_pitfall" => Ok(TunnelRelation::SimilarPitfall),
            "reusable_pattern" => Ok(TunnelRelation::ReusablePattern),
            "related" => Ok(TunnelRelation::Related),
            other => Err(MemoryXError::InvalidArg(format!("unknown tunnel relation: {other}"))),
        }
    }
}

/// OKF v0.3 inspired autonomous trust tier for MemoryX cards.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum TrustTier {
    #[default]
    AutoDistilled,
    AgentWritten,
    EvidenceVerified,
}

impl TrustTier {
    pub fn as_str(&self) -> &'static str {
        match self {
            TrustTier::AutoDistilled => "auto_distilled",
            TrustTier::AgentWritten => "agent_written",
            TrustTier::EvidenceVerified => "evidence_verified",
        }
    }

    pub fn label_zh(&self) -> &'static str {
        match self {
            TrustTier::AutoDistilled => "自动提取",
            TrustTier::AgentWritten => "Agent 写入",
            TrustTier::EvidenceVerified => "已印证",
        }
    }

    pub fn from_str(s: &str) -> Result<Self> {
        match s.trim().to_ascii_lowercase().as_str() {
            "auto_distilled" | "generated" => Ok(TrustTier::AutoDistilled),
            "agent_written" | "agent" | "agent_confirmed" => Ok(TrustTier::AgentWritten),
            "evidence_verified" | "verified" | "human_verified" => Ok(TrustTier::EvidenceVerified),
            other => Err(MemoryXError::InvalidArg(format!("unknown trust tier: {other}"))),
        }
    }

    /// Recall ranking multiplier reflecting trust level.
    pub fn recall_weight(&self) -> f64 {
        match self {
            TrustTier::AutoDistilled => 0.92,
            TrustTier::AgentWritten => 1.00,
            TrustTier::EvidenceVerified => 1.12,
        }
    }
}

/// Provenance source reference attached to a memory card (OKF v0.3 `sources`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SourceRef {
    pub kind: String,
    pub ref_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content_hash: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Wing {
    pub slug: String,
    pub name: String,
    pub repo_remote: Option<String>,
    pub root_path: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Room {
    pub wing_slug: String,
    pub slug: String,
    pub description: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Drawer {
    pub id: String,
    pub wing_slug: String,
    pub room_slug: String,
    pub session_id: Option<String>,
    pub source_host: String,
    pub role: String,
    pub content: String,
    pub content_hash: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MemoryCard {
    pub id: String,
    pub wing_slug: String,
    pub room_slug: String,
    pub hall: Hall,
    pub title: String,
    pub summary: String,
    pub body: String,
    pub keywords: Vec<String>,
    pub cause: Option<String>,
    pub outcome: Option<String>,
    pub prevention: Option<String>,
    pub drawer_id: Option<String>,
    pub source_host: String,
    pub session_id: Option<String>,
    pub status: MemoryStatus,
    pub superseded_by: Option<String>,
    pub confidence: f64,
    pub importance: f64,
    pub strength: f64,
    pub recall_count: i64,
    pub valid_from: DateTime<Utc>,
    pub valid_until: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub last_recalled_at: Option<DateTime<Utc>>,
    #[serde(default)]
    pub trust_tier: TrustTier,
    #[serde(default)]
    pub verified_at: Option<DateTime<Utc>>,
    #[serde(default)]
    pub stale_after: Option<DateTime<Utc>>,
    #[serde(default)]
    pub sources: Vec<SourceRef>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaveMemoryInput {
    pub wing_slug: Option<String>,
    pub cwd: Option<String>,
    pub room_slug: Option<String>,
    pub hall: Hall,
    pub title: String,
    pub summary: String,
    pub body: Option<String>,
    pub keywords: Option<Vec<String>>,
    pub cause: Option<String>,
    pub outcome: Option<String>,
    pub prevention: Option<String>,
    pub drawer_id: Option<String>,
    pub source_host: Option<String>,
    pub session_id: Option<String>,
    pub importance: Option<f64>,
    pub confidence: Option<f64>,
    pub supersedes_id: Option<String>,
    pub external_embedding: Option<Vec<f32>>,
    #[serde(default)]
    pub stale_after: Option<DateTime<Utc>>,
    #[serde(default)]
    pub sources: Option<Vec<SourceRef>>,
    #[serde(default)]
    pub trust_tier: Option<TrustTier>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct RecallQuery {
    pub query: String,
    pub wing_slug: Option<String>,
    pub cwd: Option<String>,
    pub room_slug: Option<String>,
    pub hall: Option<Hall>,
    pub limit: Option<usize>,
    pub include_global: Option<bool>,
    pub include_superseded: Option<bool>,
    pub min_score: Option<f64>,
    pub query_embedding: Option<Vec<f32>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScoreBreakdown {
    pub fts_rank: Option<usize>,
    pub vec_rank: Option<usize>,
    pub rrf: f64,
    pub scope_boost: f64,
    pub hall_boost: f64,
    pub decay_factor: f64,
    #[serde(default = "default_one")]
    pub trust_factor: f64,
    #[serde(default = "default_one")]
    pub freshness_factor: f64,
    #[serde(default)]
    pub is_stale: bool,
    pub final_score: f64,
}

fn default_one() -> f64 {
    1.0
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecallHit {
    pub memory: MemoryCard,
    pub score: f64,
    pub breakdown: ScoreBreakdown,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tunnel {
    pub id: String,
    pub from_memory_id: String,
    pub to_memory_id: String,
    pub relation: TunnelRelation,
    pub note: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectBrief {
    pub wing_slug: String,
    pub brief_markdown: String,
    pub est_tokens: usize,
    pub generated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaptureTurnInput {
    pub wing_slug: Option<String>,
    pub cwd: Option<String>,
    pub room_slug: Option<String>,
    pub session_id: String,
    pub source_host: Option<String>,
    pub user_text: Option<String>,
    pub assistant_text: Option<String>,
    pub distill: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaptureResult {
    pub wing_slug: String,
    pub drawer_ids: Vec<String>,
    pub distilled_memory_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ConsolidationReport {
    pub merged_duplicates: usize,
    pub superseded_conflicts: usize,
    pub promoted_global: usize,
    pub created_tunnels: usize,
    pub refreshed_briefs: usize,
    pub vault_files_written: usize,
    #[serde(default)]
    pub auto_archived: usize,
    #[serde(default)]
    pub lint_issues_fixed: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LintIssue {
    pub kind: String,
    pub severity: String,
    pub wing_slug: Option<String>,
    pub target_id: Option<String>,
    pub message: String,
    pub fixed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LintReport {
    pub checked_wings: usize,
    pub checked_memories: usize,
    pub issues_found: usize,
    pub issues_fixed: usize,
    pub ghost_files_removed: usize,
    pub stale_warnings: usize,
    pub issues: Vec<LintIssue>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct IngestReport {
    pub wing_slug: String,
    pub files_scanned: usize,
    pub files_ingested: usize,
    pub skipped_unchanged: usize,
    pub skipped_injection: usize,
    pub memories_created: usize,
    pub memory_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrainStats {
    pub wings_count: i64,
    pub rooms_count: i64,
    pub drawers_count: i64,
    pub active_memories_count: i64,
    pub superseded_memories_count: i64,
    pub archived_memories_count: i64,
    pub tunnels_count: i64,
    pub total_recalls: i64,
    pub est_tokens_saved: i64,
    pub hall_counts: Vec<(String, i64)>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CodeModeResult {
    pub ok: bool,
    pub value: serde_json::Value,
    pub logs: Vec<String>,
    pub truncated: bool,
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyActivity {
    pub date: String,
    pub new_memories: i64,
    pub new_drawers: i64,
    pub tokens_saved: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HallBreakdown {
    pub hall: String,
    pub label_zh: String,
    pub count: i64,
    pub percent: f64,
    pub total_recalls: i64,
    pub avg_strength: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WingBreakdown {
    pub slug: String,
    pub name: String,
    pub memories_count: i64,
    pub drawers_count: i64,
    pub tokens_saved: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthBreakdown {
    pub active_fresh: i64,
    pub active_reinforced: i64,
    pub superseded: i64,
    pub archived: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrainAnalytics {
    pub stats: BrainStats,
    pub daily_7d: Vec<DailyActivity>,
    pub heatmap_42d: Vec<DailyActivity>,
    pub hall_breakdown: Vec<HallBreakdown>,
    pub wing_breakdown: Vec<WingBreakdown>,
    pub top_keywords: Vec<(String, i64)>,
    pub recent_tunnels: Vec<Tunnel>,
    pub health: HealthBreakdown,
    #[serde(default)]
    pub platform_breakdown: Vec<PlatformBreakdown>,
}

pub fn normalize_source_host(raw: &str) -> String {
    let lower = raw.trim().to_ascii_lowercase();
    match lower.as_str() {
        "" | "memoryx" => "memoryx".to_string(),
        "dsh" | "dsh-ui" | "deepseek-harness" => "dsh".to_string(),
        "antigravity" | "agy" | "google-antigravity" => "antigravity".to_string(),
        "claude" | "claude-code" | "claudecode" => "claude-code".to_string(),
        "cursor" => "cursor".to_string(),
        "codex" => "codex".to_string(),
        "memoryx-evolve" | "evolve" => "memoryx-evolve".to_string(),
        "code-mode" | "codemode" => "code-mode".to_string(),
        "cli" => "cli".to_string(),
        "mcp" => "mcp".to_string(),
        other => other.to_string(),
    }
}

pub fn source_host_label(host: &str) -> &'static str {
    match normalize_source_host(host).as_str() {
        "dsh" => "DSH",
        "antigravity" => "Antigravity",
        "claude-code" => "Claude Code",
        "cursor" => "Cursor",
        "codex" => "Codex",
        "memoryx-evolve" => "MemoryX 自进化",
        "code-mode" => "Code Mode",
        "cli" => "CLI",
        "mcp" => "MCP",
        _ => "MemoryX",
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlatformBreakdown {
    pub host: String,
    pub label: String,
    pub memories_count: i64,
    pub drawers_count: i64,
    pub percent: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphNode {
    pub id: String,
    pub wing_slug: String,
    pub room_slug: String,
    pub hall: Hall,
    pub title: String,
    pub summary: String,
    pub source_host: String,
    pub status: MemoryStatus,
    pub importance: f64,
    pub strength: f64,
    pub recall_count: i64,
    pub degree: usize,
    #[serde(default)]
    pub hub_score: f64,
    #[serde(default)]
    pub trust_tier: TrustTier,
    pub keywords: Vec<String>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphEdge {
    pub source: String,
    pub target: String,
    pub relation: String,
    pub note: Option<String>,
    pub weight: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KnowledgeGraph {
    pub nodes: Vec<GraphNode>,
    pub edges: Vec<GraphEdge>,
    pub wings: Vec<String>,
    pub platforms: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkedNoteRef {
    pub id: String,
    pub title: String,
    pub wing_slug: String,
    pub hall: Hall,
    pub source_host: String,
    pub relation: String,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteDetail {
    pub card: MemoryCard,
    pub outgoing_links: Vec<LinkedNoteRef>,
    pub backlinks: Vec<LinkedNoteRef>,
    pub markdown: String,
    pub drawer: Option<Drawer>,
}
