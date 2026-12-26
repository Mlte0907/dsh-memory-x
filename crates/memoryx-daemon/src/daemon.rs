use std::fs;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{Html, IntoResponse};
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use memoryx_core::{
    estimate_tokens, run_code, sync_vault, CaptureTurnInput, ConsolidationReport, Hall,
    MemoryStatus, MemoryStore, RecallQuery, SaveMemoryInput,
};
use serde::{Deserialize, Serialize};
use tokio::net::TcpListener;
use tracing::{info, warn};

use crate::paths;

const DASHBOARD_HTML: &str = include_str!("dashboard.html");

#[derive(Clone)]
pub struct DaemonState {
    pub store: Arc<Mutex<MemoryStore>>,
    pub vault_dir: PathBuf,
    pub last_activity_epoch: Arc<AtomicU64>,
    pub dirty: Arc<AtomicBool>,
    pub pending_turns: Arc<AtomicU64>,
    pub last_evolve_epoch: Arc<AtomicU64>,
    pub last_auto_evolve_at: Arc<Mutex<Option<String>>>,
    pub last_evolve_report: Arc<Mutex<Option<ConsolidationReport>>>,
}

impl DaemonState {
    fn touch(&self) {
        self.last_activity_epoch
            .store(now_epoch(), Ordering::Relaxed);
    }

    fn mark_dirty(&self, is_turn: bool) {
        self.touch();
        self.dirty.store(true, Ordering::Relaxed);
        if is_turn {
            self.pending_turns.fetch_add(1, Ordering::Relaxed);
        }
    }

    fn record_evolve(&self, rep: ConsolidationReport) {
        let ts = chrono::Utc::now().to_rfc3339();
        self.dirty.store(false, Ordering::Relaxed);
        self.pending_turns.store(0, Ordering::Relaxed);
        self.last_evolve_epoch.store(now_epoch(), Ordering::Relaxed);
        if let Ok(mut at) = self.last_auto_evolve_at.lock() {
            *at = Some(ts);
        }
        if let Ok(mut lr) = self.last_evolve_report.lock() {
            *lr = Some(rep);
        }
    }
}

fn run_autonomous_evolve(st: &DaemonState, wing_slug: Option<&str>) -> Result<ConsolidationReport, String> {
    let guard = st
        .store
        .lock()
        .map_err(|_| "lock poisoned".to_string())?;
    let rep = guard
        .consolidate(wing_slug, Some(&st.vault_dir))
        .map_err(|e| e.to_string())?;
    drop(guard);
    st.record_evolve(rep.clone());
    Ok(rep)
}

fn now_epoch() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

#[derive(Serialize)]
struct ErrorPayload {
    ok: bool,
    error: String,
}

fn err_resp(status: StatusCode, msg: impl Into<String>) -> (StatusCode, Json<ErrorPayload>) {
    (
        status,
        Json(ErrorPayload {
            ok: false,
            error: msg.into(),
        }),
    )
}

#[derive(Deserialize)]
struct BriefQuery {
    wing: Option<String>,
    cwd: Option<String>,
}

#[derive(Deserialize)]
struct MemoriesQuery {
    wing: Option<String>,
    hall: Option<String>,
    status: Option<String>,
    limit: Option<usize>,
}

#[derive(Deserialize)]
struct GraphQuery {
    wing: Option<String>,
    host: Option<String>,
    include_archived: Option<bool>,
    limit: Option<usize>,
}

#[derive(Deserialize)]
struct CodeRequest {
    script: String,
    wing_slug: Option<String>,
    cwd: Option<String>,
    allow_write: Option<bool>,
}

#[derive(Deserialize)]
struct CompactStartRequest {
    wing_slug: Option<String>,
    cwd: Option<String>,
    session_id: String,
    summary_text: Option<String>,
}

#[derive(Deserialize)]
struct CompactSnapshotRequest {
    wing_slug: Option<String>,
    cwd: Option<String>,
    session_id: String,
}

#[derive(Deserialize, Default)]
struct EvolveRequest {
    wing_slug: Option<String>,
}

#[derive(Deserialize, Default)]
struct LintQuery {
    wing: Option<String>,
    fix: Option<bool>,
}

#[derive(Deserialize)]
struct IngestRequest {
    cwd: String,
    wing_slug: Option<String>,
    force: Option<bool>,
}

#[derive(Deserialize)]
struct RecentDrawersQuery {
    wing: Option<String>,
    limit: Option<usize>,
}

#[derive(Deserialize)]
struct BriefOverrideRequest {
    wing_slug: String,
    brief_markdown: String,
}

#[derive(Deserialize)]
struct SupersedeRequest {
    old_id: String,
    new_id: String,
    note: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub struct DaemonInfo {
    pub pid: u32,
    pub port: u16,
    pub base_url: String,
}

pub async fn run_daemon(bind_host: &str, port: u16) -> Result<(), Box<dyn std::error::Error>> {
    let db_path = paths::db_path();
    let vault_dir = paths::vault_dir();
    let store = MemoryStore::open(&db_path)?;
    let _ = sync_vault(&store, &vault_dir);

    let state = DaemonState {
        store: Arc::new(Mutex::new(store)),
        vault_dir: vault_dir.clone(),
        last_activity_epoch: Arc::new(AtomicU64::new(now_epoch())),
        dirty: Arc::new(AtomicBool::new(false)),
        pending_turns: Arc::new(AtomicU64::new(0)),
        last_evolve_epoch: Arc::new(AtomicU64::new(0)),
        last_auto_evolve_at: Arc::new(Mutex::new(None)),
        last_evolve_report: Arc::new(Mutex::new(None)),
    };

    // Initial startup autonomous consolidation (cleans any legacy noise & syncs briefs/vault 5s after boot).
    let boot_state = state.clone();
    tokio::spawn(async move {
        tokio::time::sleep(Duration::from_secs(5)).await;
        match run_autonomous_evolve(&boot_state, None) {
            Ok(rep) => info!(?rep, "startup autonomous consolidation completed"),
            Err(e) => warn!(error = %e, "startup autonomous consolidation failed"),
        }
    });

    // Event-driven autonomous self-evolution loop (every 20s):
    // triggers if (dirty AND (idle >= 60s OR pending_turns >= 5)) OR periodic 15m maintenance.
    let bg_state = state.clone();
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(20));
        interval.tick().await;
        loop {
            interval.tick().await;
            let now = now_epoch();
            let idle_secs = now.saturating_sub(bg_state.last_activity_epoch.load(Ordering::Relaxed));
            let since_evolve = now.saturating_sub(bg_state.last_evolve_epoch.load(Ordering::Relaxed));
            let dirty = bg_state.dirty.load(Ordering::Relaxed);
            let pending = bg_state.pending_turns.load(Ordering::Relaxed);

            let should_run = (dirty && (idle_secs >= 60 || pending >= 5))
                || (idle_secs >= 900 && since_evolve >= 900);

            if should_run {
                match run_autonomous_evolve(&bg_state, None) {
                    Ok(rep) => {
                        if rep.merged_duplicates
                            + rep.superseded_conflicts
                            + rep.promoted_global
                            + rep.auto_archived
                            > 0
                        {
                            info!(?rep, "autonomous background consolidation completed");
                        }
                    }
                    Err(e) => warn!(error = %e, "autonomous background consolidation failed"),
                }
            }
        }
    });

    let app = Router::new()
        .route("/", get(get_dashboard))
        .route("/health", get(get_health))
        .route("/api/stats", get(get_stats))
        .route("/api/analytics", get(get_analytics))
        .route("/api/setup", get(get_setup))
        .route("/api/wings", get(get_wings))
        .route("/api/memories", get(get_memories))
        .route("/api/graph", get(get_graph))
        .route("/api/note/:id", get(get_note))
        .route("/api/memory/:id", delete(delete_memory))
        .route("/api/memory/:id/archive", post(post_archive_memory))
        .route("/api/brief", get(get_brief))
        .route("/api/brief/override", post(post_brief_override))
        .route("/api/drawer/:id", get(get_drawer))
        .route("/api/drawers/recent", get(get_recent_drawers))
        .route("/api/recall", post(post_recall))
        .route("/api/save", post(post_save))
        .route("/api/memory/supersede", post(post_supersede))
        .route("/api/code", post(post_code))
        .route("/api/capture", post(post_capture))
        .route("/api/compact/start", post(post_compact_start))
        .route("/api/compact/snapshot", post(post_compact_snapshot))
        .route("/api/evolve", post(post_evolve))
        .route("/api/lint", get(get_lint))
        .route("/api/lint/fix", post(post_lint_fix))
        .route("/api/ingest", post(post_ingest))
        .with_state(state);

    let addr: SocketAddr = format!("{bind_host}:{port}").parse()?;
    let listener = TcpListener::bind(addr).await?;
    let local_port = listener.local_addr()?.port();
    let info_file = paths::daemon_info_path();
    let info = DaemonInfo {
        pid: std::process::id(),
        port: local_port,
        base_url: format!("http://{bind_host}:{local_port}"),
    };
    if let Some(p) = info_file.parent() {
        let _ = fs::create_dir_all(p);
    }
    let _ = fs::write(&info_file, serde_json::to_string_pretty(&info)?);
    info!(url = %info.base_url, db = %db_path.display(), "MemoryX daemon listening");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    let _ = fs::remove_file(&info_file);
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}

async fn get_dashboard() -> Html<&'static str> {
    Html(DASHBOARD_HTML)
}

async fn get_health() -> impl IntoResponse {
    Json(serde_json::json!({
        "ok": true,
        "service": "memoryx-daemon",
        "version": env!("CARGO_PKG_VERSION"),
        "pid": std::process::id(),
    }))
}

async fn get_stats(State(st): State<DaemonState>) -> impl IntoResponse {
    let guard = st.store.lock().map_err(|_| err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned"));
    match guard {
        Ok(g) => match g.get_stats() {
            Ok(s) => Json(s).into_response(),
            Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
        },
        Err(e) => e.into_response(),
    }
}

async fn get_analytics(State(st): State<DaemonState>) -> impl IntoResponse {
    let guard = st.store.lock().map_err(|_| err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned"));
    match guard {
        Ok(g) => match g.get_analytics() {
            Ok(a) => {
                let mut val = serde_json::to_value(a).unwrap_or_else(|_| serde_json::json!({}));
                let last_run_at = st.last_auto_evolve_at.lock().ok().and_then(|x| x.clone());
                let last_report = st.last_evolve_report.lock().ok().and_then(|x| x.clone());
                if let Some(obj) = val.as_object_mut() {
                    obj.insert(
                        "auto_evolution".to_string(),
                        serde_json::json!({
                            "enabled": true,
                            "mode": "autonomous",
                            "last_run_at": last_run_at,
                            "last_report": last_report,
                        }),
                    );
                }
                Json(val).into_response()
            }
            Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
        },
        Err(e) => e.into_response(),
    }
}

async fn get_setup(State(st): State<DaemonState>) -> impl IntoResponse {
    let exe = std::env::current_exe()
        .map(|p| p.display().to_string())
        .unwrap_or_else(|_| "memoryx".to_string());
    let vault = st.vault_dir.display().to_string();
    let make_cfg = |host: &str| {
        serde_json::json!({
            "mcpServers": {
                "memoryx": {
                    "command": exe,
                    "args": ["mcp", "--host", host],
                    "env": { "MEMORYX_SOURCE_HOST": host }
                }
            }
        })
    };
    let antigravity_hooks = serde_json::json!({
        "memoryx-auto-brain": {
            "enabled": true,
            "SessionStart": [{ "type": "command", "command": format!("\"{exe}\" hook antigravity-start"), "timeout": 5 }],
            "Stop": [{ "type": "command", "command": format!("\"{exe}\" hook antigravity-stop"), "timeout": 10 }]
        }
    });
    let claude_code_hooks = serde_json::json!({
        "hooks": {
            "SessionStart": [{ "hooks": [{ "type": "command", "command": format!("\"{exe}\" hook claude-start") }] }],
            "Stop": [{ "hooks": [{ "type": "command", "command": format!("\"{exe}\" hook claude-stop") }] }],
            "PreCompact": [{ "hooks": [{ "type": "command", "command": format!("\"{exe}\" hook claude-pre-compact") }] }]
        }
    });
    let cursor_hooks = serde_json::json!({
        "version": 1,
        "hooks": {
            "stop": [{ "command": format!("\"{exe}\" hook cursor-stop") }]
        }
    });
    Json(serde_json::json!({
        "ok": true,
        "binary_path": exe,
        "vault_dir": vault,
        "antigravity_config_path": "~/.gemini/config/mcp_config.json",
        "claude_code": format!("claude mcp add memoryx -e MEMORYX_SOURCE_HOST=claude-code -- \"{exe}\" mcp --host claude-code --cwd ."),
        "cursor": serde_json::to_string_pretty(&make_cfg("cursor")).unwrap_or_default(),
        "antigravity": serde_json::to_string_pretty(&make_cfg("antigravity")).unwrap_or_default(),
        "antigravity_hooks": serde_json::to_string_pretty(&antigravity_hooks).unwrap_or_default(),
        "claude_code_hooks": serde_json::to_string_pretty(&claude_code_hooks).unwrap_or_default(),
        "cursor_hooks": serde_json::to_string_pretty(&cursor_hooks).unwrap_or_default(),
    }))
}

async fn get_graph(
    State(st): State<DaemonState>,
    Query(q): Query<GraphQuery>,
) -> impl IntoResponse {
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.get_graph(
        q.wing.as_deref(),
        q.host.as_deref(),
        q.include_archived.unwrap_or(false),
        q.limit.unwrap_or(140),
    ) {
        Ok(graph) => Json(serde_json::json!({ "ok": true, "graph": graph })).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn get_note(State(st): State<DaemonState>, Path(id): Path<String>) -> impl IntoResponse {
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.get_note_detail(&id) {
        Ok(Some(detail)) => Json(serde_json::json!({ "ok": true, "note": detail })).into_response(),
        Ok(None) => err_resp(StatusCode::NOT_FOUND, format!("note {id} not found")).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn post_archive_memory(
    State(st): State<DaemonState>,
    Path(id): Path<String>,
) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.archive_memory(&id) {
        Ok(()) => {
            let _ = sync_vault(&g, &st.vault_dir);
            Json(serde_json::json!({ "ok": true, "id": id })).into_response()
        }
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn delete_memory(
    State(st): State<DaemonState>,
    Path(id): Path<String>,
) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.delete_memory(&id) {
        Ok(deleted) => {
            let _ = sync_vault(&g, &st.vault_dir);
            Json(serde_json::json!({ "ok": deleted, "id": id })).into_response()
        }
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn get_wings(State(st): State<DaemonState>) -> impl IntoResponse {
    let guard = st.store.lock().map_err(|_| err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned"));
    match guard {
        Ok(g) => match g.list_wings() {
            Ok(w) => Json(w).into_response(),
            Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
        },
        Err(e) => e.into_response(),
    }
}

async fn get_memories(
    State(st): State<DaemonState>,
    Query(q): Query<MemoriesQuery>,
) -> impl IntoResponse {
    let hall = match q.hall.as_deref().filter(|s| !s.is_empty()) {
        Some(h) => match Hall::from_str(h) {
            Ok(parsed) => Some(parsed),
            Err(e) => return err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
        },
        None => None,
    };
    let status = match q.status.as_deref().filter(|s| !s.is_empty()) {
        Some(s) => match MemoryStatus::from_str(s) {
            Ok(parsed) => Some(parsed),
            Err(e) => return err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
        },
        None => Some(MemoryStatus::Active),
    };
    let limit = q.limit.unwrap_or(50).clamp(1, 200);
    let wing = q.wing.as_deref().filter(|s| !s.is_empty());

    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.list_memories(wing, hall, status, limit) {
        Ok(list) => Json(list).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn get_brief(State(st): State<DaemonState>, Query(q): Query<BriefQuery>) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.render_wakeup_context(q.wing.as_deref(), q.cwd.as_deref()) {
        Ok((combined, brief)) => Json(serde_json::json!({
            "wing_slug": brief.wing_slug,
            "brief_markdown": brief.brief_markdown,
            "combined": combined,
            "est_tokens": estimate_tokens(&combined),
            "generated_at": brief.generated_at,
        }))
        .into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn get_drawer(State(st): State<DaemonState>, Path(id): Path<String>) -> impl IntoResponse {
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.get_drawer(&id) {
        Ok(Some(d)) => Json(d).into_response(),
        Ok(None) => err_resp(StatusCode::NOT_FOUND, format!("drawer {id} not found")).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

#[derive(Deserialize)]
struct RecallRequestBody {
    #[serde(flatten)]
    query: RecallQuery,
    session_id: Option<String>,
}

async fn post_recall(
    State(st): State<DaemonState>,
    Json(req): Json<RecallRequestBody>,
) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.recall(&req.query) {
        Ok(hits) => {
            let ids: Vec<String> = hits.iter().map(|h| h.memory.id.clone()).collect();
            let _ = g.mark_recalled(&ids, req.session_id.as_deref());
            Json(serde_json::json!({
                "ok": true,
                "count": hits.len(),
                "hits": hits,
            }))
            .into_response()
        }
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}

async fn post_save(
    State(st): State<DaemonState>,
    Json(input): Json<SaveMemoryInput>,
) -> impl IntoResponse {
    st.mark_dirty(false);
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.save_memory(input) {
        Ok(card) => {
            let _ = sync_vault(&g, &st.vault_dir);
            Json(card).into_response()
        }
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}

async fn post_code(State(st): State<DaemonState>, Json(req): Json<CodeRequest>) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    let wing = match g.resolve_wing(req.wing_slug.as_deref(), req.cwd.as_deref()) {
        Ok(w) => Some(w),
        Err(e) => return err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    };
    match run_code(&g, &req.script, wing.as_deref(), req.allow_write.unwrap_or(true)) {
        Ok(res) => Json(res).into_response(),
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}

async fn post_capture(
    State(st): State<DaemonState>,
    Json(input): Json<CaptureTurnInput>,
) -> impl IntoResponse {
    st.mark_dirty(true);
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.capture_turn(&input) {
        Ok(res) => Json(res).into_response(),
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}

async fn post_compact_start(
    State(st): State<DaemonState>,
    Json(req): Json<CompactStartRequest>,
) -> impl IntoResponse {
    st.mark_dirty(false);
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    let wing = match g.resolve_wing(req.wing_slug.as_deref(), req.cwd.as_deref()) {
        Ok(w) => w,
        Err(e) => return err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    };
    let mut drawer_ids = Vec::new();
    if let Some(txt) = req.summary_text.as_deref().filter(|s| !s.trim().is_empty()) {
        if let Ok(d) = g.append_drawer(
            &wing,
            Some("compaction"),
            Some(&req.session_id),
            "dsh",
            "compaction_checkpoint",
            txt,
        ) {
            drawer_ids.push(d.id);
        }
    }
    Json(serde_json::json!({
        "ok": true,
        "wing_slug": wing,
        "drawer_ids": drawer_ids,
    }))
    .into_response()
}

async fn post_compact_snapshot(
    State(st): State<DaemonState>,
    Json(req): Json<CompactSnapshotRequest>,
) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    let wing = match g.resolve_wing(req.wing_slug.as_deref(), req.cwd.as_deref()) {
        Ok(w) => w,
        Err(e) => return err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    };
    match g.render_post_compact_snapshot(Some(&wing), None, &req.session_id) {
        Ok(snapshot) => Json(serde_json::json!({
            "ok": true,
            "wing_slug": wing,
            "snapshot_markdown": snapshot,
            "est_tokens": estimate_tokens(&snapshot),
        }))
        .into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn post_evolve(
    State(st): State<DaemonState>,
    req_opt: Option<Json<EvolveRequest>>,
) -> impl IntoResponse {
    st.touch();
    let req = req_opt.map(|j| j.0).unwrap_or_default();
    match run_autonomous_evolve(&st, req.wing_slug.as_deref()) {
        Ok(rep) => Json(rep).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e).into_response(),
    }
}

async fn get_lint(
    State(st): State<DaemonState>,
    Query(q): Query<LintQuery>,
) -> impl IntoResponse {
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.lint(q.wing.as_deref(), Some(&st.vault_dir), q.fix.unwrap_or(false)) {
        Ok(rep) => Json(rep).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn post_lint_fix(
    State(st): State<DaemonState>,
    req_opt: Option<Json<EvolveRequest>>,
) -> impl IntoResponse {
    let req = req_opt.map(|j| j.0).unwrap_or_default();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.lint(req.wing_slug.as_deref(), Some(&st.vault_dir), true) {
        Ok(rep) => {
            if rep.issues_fixed > 0 {
                let _ = sync_vault(&g, &st.vault_dir);
            }
            Json(rep).into_response()
        }
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn post_ingest(
    State(st): State<DaemonState>,
    Json(req): Json<IngestRequest>,
) -> impl IntoResponse {
    st.mark_dirty(false);
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    let cwd = PathBuf::from(req.cwd.trim());
    match g.ingest_workspace(&cwd, req.wing_slug.as_deref(), req.force.unwrap_or(false)) {
        Ok(rep) => {
            if rep.memories_created > 0 {
                let _ = sync_vault(&g, &st.vault_dir);
            }
            Json(rep).into_response()
        }
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}

async fn get_recent_drawers(
    State(st): State<DaemonState>,
    Query(q): Query<RecentDrawersQuery>,
) -> impl IntoResponse {
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    let wing = q.wing.as_deref().filter(|s| !s.trim().is_empty());
    match g.list_recent_drawers(wing, q.limit.unwrap_or(12)) {
        Ok(list) => Json(serde_json::json!({ "ok": true, "drawers": list })).into_response(),
        Err(e) => err_resp(StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
    }
}

async fn post_brief_override(
    State(st): State<DaemonState>,
    Json(req): Json<BriefOverrideRequest>,
) -> impl IntoResponse {
    st.touch();
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.override_l1_brief(&req.wing_slug, &req.brief_markdown) {
        Ok(brief) => {
            let _ = sync_vault(&g, &st.vault_dir);
            Json(serde_json::json!({ "ok": true, "brief": brief })).into_response()
        }
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}

async fn post_supersede(
    State(st): State<DaemonState>,
    Json(req): Json<SupersedeRequest>,
) -> impl IntoResponse {
    st.mark_dirty(false);
    let Ok(g) = st.store.lock() else {
        return err_resp(StatusCode::INTERNAL_SERVER_ERROR, "lock poisoned").into_response();
    };
    match g.supersede_memory(&req.old_id, &req.new_id, req.note.as_deref()) {
        Ok(()) => {
            let _ = sync_vault(&g, &st.vault_dir);
            Json(serde_json::json!({ "ok": true })).into_response()
        }
        Err(e) => err_resp(StatusCode::BAD_REQUEST, e.to_string()).into_response(),
    }
}
