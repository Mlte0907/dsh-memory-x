use std::io::{self, BufRead, Write};
use std::path::PathBuf;

use memoryx_core::{
    run_code, sync_vault, Hall, MemoryStore, RecallQuery, SaveMemoryInput, CODE_MODE_DTS,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::paths;

#[derive(Deserialize)]
struct RpcRequest {
    #[allow(dead_code)]
    jsonrpc: Option<String>,
    id: Option<Value>,
    method: String,
    #[serde(default)]
    params: Value,
}

#[derive(Serialize)]
struct RpcResponse {
    jsonrpc: &'static str,
    id: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<Value>,
}

pub struct McpContext {
    pub store: MemoryStore,
    pub vault_dir: PathBuf,
    pub default_cwd: Option<String>,
    pub source_host: String,
}

impl McpContext {
    pub fn open(
        default_cwd: Option<String>,
        source_host: Option<String>,
    ) -> Result<Self, Box<dyn std::error::Error>> {
        let store = MemoryStore::open(paths::db_path())?;
        Ok(Self {
            store,
            vault_dir: paths::vault_dir(),
            default_cwd,
            source_host: memoryx_core::normalize_source_host(
                source_host.as_deref().unwrap_or("mcp"),
            ),
        })
    }
}

pub fn run_mcp_stdio(
    default_cwd: Option<String>,
    source_host: Option<String>,
) -> Result<(), Box<dyn std::error::Error>> {
    let ctx = McpContext::open(default_cwd, source_host)?;
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    for line_res in stdin.lock().lines() {
        let line = line_res?;
        if line.trim().is_empty() {
            continue;
        }
        if let Some(resp_line) = process_mcp_line(&ctx, &line) {
            writeln!(out, "{resp_line}")?;
            out.flush()?;
        }
    }
    Ok(())
}

/// Process one JSON-RPC 2.0 line and optionally return a serialized JSON-RPC response.
pub fn process_mcp_line(ctx: &McpContext, line: &str) -> Option<String> {
    let req: RpcRequest = match serde_json::from_str(line) {
        Ok(r) => r,
        Err(e) => {
            let err = RpcResponse {
                jsonrpc: "2.0",
                id: Value::Null,
                result: None,
                error: Some(json!({ "code": -32700, "message": format!("Parse error: {e}") })),
            };
            return serde_json::to_string(&err).ok();
        }
    };

    // Notifications (no id) do not receive responses per JSON-RPC 2.0 / MCP.
    let id = req.id?;

    let resp = match req.method.as_str() {
        "initialize" => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({
                "protocolVersion": "2024-11-05",
                "capabilities": {
                    "tools": { "listChanged": false },
                    "resources": { "subscribe": false, "listChanged": false }
                },
                "serverInfo": {
                    "name": "memoryx",
                    "version": env!("CARGO_PKG_VERSION")
                },
                "instructions": "MemoryX is your persistent cross-host Palace brain. Check memoryx://l1/brief resource or call memory_recall / memory_code before re-exploring codebases."
            })),
            error: None,
        },
        "ping" => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({})),
            error: None,
        },
        "tools/list" => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({ "tools": mcp_tools_schema() })),
            error: None,
        },
        "tools/call" => handle_tool_call(ctx, id, &req.params),
        "resources/list" => handle_resources_list(ctx, id),
        "resources/read" => handle_resources_read(ctx, id, &req.params),
        other => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: None,
            error: Some(json!({ "code": -32601, "message": format!("Method not found: {other}") })),
        },
    };

    serde_json::to_string(&resp).ok()
}

pub fn mcp_tools_schema() -> Vec<Value> {
    vec![
        json!({
            "name": "memory_recall",
            "description": "Search MemoryX Palace (pitfalls, golden cases, architectural decisions, project atlas, preferences) using hybrid BM25 + vector RRF + temporal weighting. Saves tokens by retrieving curated memory instead of re-reading files.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": { "type": "string", "description": "Search query in Chinese, English, or code identifiers." },
                    "wing": { "type": "string", "description": "Optional project wing slug (defaults to current workspace wing + global)." },
                    "hall": { "type": "string", "enum": ["atlas", "decisions", "pitfalls", "golden_cases", "profile", "episodes"] },
                    "limit": { "type": "integer", "minimum": 1, "maximum": 20, "default": 5 },
                    "include_superseded": { "type": "boolean", "default": false }
                },
                "required": ["query"]
            }
        }),
        json!({
            "name": "memory_write",
            "description": "Persist a curated pitfall, golden case, architectural decision, atlas note, or user preference into MemoryX Palace. Supports bi-temporal replacement via supersedes_id.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "hall": { "type": "string", "enum": ["atlas", "decisions", "pitfalls", "golden_cases", "profile"] },
                    "title": { "type": "string", "description": "Concise title (<= 80 chars)." },
                    "summary": { "type": "string", "description": "Core takeaway or rule." },
                    "body": { "type": "string", "description": "Optional detailed context or code snippet." },
                    "wing": { "type": "string", "description": "Target project wing (defaults to workspace wing; use 'global' for cross-project)." },
                    "room": { "type": "string", "description": "Sub-topic/module room (e.g. auth, build, hooks)." },
                    "keywords": { "type": "array", "items": { "type": "string" } },
                    "cause": { "type": "string", "description": "Root cause (for pitfalls/decisions)." },
                    "source_host": { "type": "string", "description": "Origin agent platform (e.g. dsh, antigravity, claude-code, cursor)." },
                    "outcome": { "type": "string", "description": "Observed result." },
                    "prevention": { "type": "string", "description": "Rule to prevent recurrence." },
                    "supersedes_id": { "type": "string", "description": "Optional older memory ID replaced by this update." }
                },
                "required": ["hall", "title", "summary"]
            }
        }),
        json!({
            "name": "memory_code",
            "description": format!("Execute a short sandboxed JavaScript snippet against the MemoryX `mem` SDK for multi-hop recall, drawer inspection, tunnel traversal, and token-efficient aggregation without polluting chat context.\n\n{}", CODE_MODE_DTS),
            "inputSchema": {
                "type": "object",
                "properties": {
                    "script": { "type": "string", "description": "JavaScript body returning JSON-serializable summary." },
                    "wing": { "type": "string", "description": "Optional default wing." },
                    "allow_write": { "type": "boolean", "default": false }
                },
                "required": ["script"]
            }
        }),
    ]
}

fn handle_tool_call(ctx: &McpContext, id: Value, params: &Value) -> RpcResponse {
    let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
    let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));

    let result = match name {
        "memory_recall" => exec_recall(ctx, &args),
        "memory_write" => exec_write(ctx, &args),
        "memory_code" => exec_code(ctx, &args),
        other => Err(format!("Unknown tool: {other}")),
    };

    match result {
        Ok(text) => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({
                "content": [{ "type": "text", "text": text }],
                "isError": false
            })),
            error: None,
        },
        Err(msg) => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({
                "content": [{ "type": "text", "text": format!("Error: {msg}") }],
                "isError": true
            })),
            error: None,
        },
    }
}

fn exec_recall(ctx: &McpContext, args: &Value) -> Result<String, String> {
    let query = args
        .get("query")
        .and_then(|v| v.as_str())
        .ok_or("missing query")?
        .to_string();
    let wing_slug = args
        .get("wing")
        .and_then(|v| v.as_str())
        .map(ToOwned::to_owned);
    let hall = args
        .get("hall")
        .and_then(|v| v.as_str())
        .map(Hall::from_str)
        .transpose()
        .map_err(|e| e.to_string())?;
    let limit = args
        .get("limit")
        .and_then(|v| v.as_u64())
        .map(|n| n as usize)
        .unwrap_or(5);
    let include_superseded = args.get("include_superseded").and_then(|v| v.as_bool());

    let hits = ctx
        .store
        .recall(&RecallQuery {
            query,
            wing_slug,
            cwd: ctx.default_cwd.clone(),
            room_slug: None,
            hall,
            limit: Some(limit),
            include_global: Some(true),
            include_superseded,
            min_score: None,
            query_embedding: None,
        })
        .map_err(|e| e.to_string())?;

    let ids: Vec<String> = hits.iter().map(|h| h.memory.id.clone()).collect();
    let _ = ctx.store.mark_recalled(&ids, None);

    if hits.is_empty() {
        return Ok("No matching memories found.".to_string());
    }

    let mut lines = Vec::with_capacity(hits.len());
    for h in hits {
        let m = h.memory;
        let mut line = format!(
            "- [{} | {}:{} | via {} | score={:.2}] **{}**: {}",
            m.id,
            m.wing_slug,
            m.hall.as_str(),
            m.source_host,
            h.score,
            m.title,
            m.summary
        );
        if let Some(c) = m.cause.as_deref() {
            line.push_str(&format!("\n  Cause: {c}"));
        }
        if let Some(p) = m.prevention.as_deref() {
            line.push_str(&format!("\n  Prevention: {p}"));
        }
        if let Some(did) = m.drawer_id.as_deref() {
            line.push_str(&format!(" (drawer={did})"));
        }
        lines.push(line);
    }
    Ok(lines.join("\n"))
}

fn exec_write(ctx: &McpContext, args: &Value) -> Result<String, String> {
    let hall_s = args
        .get("hall")
        .and_then(|v| v.as_str())
        .ok_or("missing hall")?;
    let hall = Hall::from_str(hall_s).map_err(|e| e.to_string())?;
    let title = args
        .get("title")
        .and_then(|v| v.as_str())
        .ok_or("missing title")?
        .to_string();
    let summary = args
        .get("summary")
        .and_then(|v| v.as_str())
        .ok_or("missing summary")?
        .to_string();

    let keywords = args.get("keywords").and_then(|v| v.as_array()).map(|arr| {
        arr.iter()
            .filter_map(|x| x.as_str().map(ToOwned::to_owned))
            .collect::<Vec<_>>()
    });

    let card = ctx
        .store
        .save_memory(SaveMemoryInput {
            wing_slug: args
                .get("wing")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned),
            cwd: ctx.default_cwd.clone(),
            room_slug: args
                .get("room")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned),
            hall,
            title,
            summary,
            body: args.get("body").and_then(|v| v.as_str()).map(ToOwned::to_owned),
            keywords,
            cause: args
                .get("cause")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned),
            outcome: args
                .get("outcome")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned),
            prevention: args
                .get("prevention")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned),
            drawer_id: None,
            source_host: Some(
                args.get("source_host")
                    .and_then(|v| v.as_str())
                    .map(ToOwned::to_owned)
                    .unwrap_or_else(|| ctx.source_host.clone()),
            ),
            session_id: None,
            importance: None,
            confidence: None,
            supersedes_id: args
                .get("supersedes_id")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned),
            external_embedding: None,
            stale_after: None,
            sources: None,
            trust_tier: None,
        })
        .map_err(|e| e.to_string())?;

    let _ = sync_vault(&ctx.store, &ctx.vault_dir);
    Ok(format!(
        "Saved `{}` (via `{}`) into `{}/{}`: {}",
        card.id,
        card.source_host,
        card.wing_slug,
        card.hall.as_str(),
        card.title
    ))
}

fn exec_code(ctx: &McpContext, args: &Value) -> Result<String, String> {
    let script = args
        .get("script")
        .and_then(|v| v.as_str())
        .ok_or("missing script")?;
    let wing = match args.get("wing").and_then(|v| v.as_str()) {
        Some(w) => Some(w.to_string()),
        None => ctx
            .store
            .resolve_wing(None, ctx.default_cwd.as_deref())
            .ok(),
    };
    let allow_write = args
        .get("allow_write")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    let res = run_code(&ctx.store, script, wing.as_deref(), allow_write).map_err(|e| e.to_string())?;
    serde_json::to_string_pretty(&res).map_err(|e| e.to_string())
}

fn handle_resources_list(ctx: &McpContext, id: Value) -> RpcResponse {
    let mut resources = vec![json!({
        "uri": "memoryx://l0/identity",
        "name": "MemoryX L0 Identity",
        "description": "Compact user preferences and active wings directory",
        "mimeType": "text/markdown"
    })];
    if let Ok(wings) = ctx.store.list_wings() {
        for w in wings {
            resources.push(json!({
                "uri": format!("memoryx://l1/brief/{}", w.slug),
                "name": format!("L1 Brief: {}", w.name),
                "description": "Zero-cold-start one-page project brief",
                "mimeType": "text/markdown"
            }));
        }
    }
    RpcResponse {
        jsonrpc: "2.0",
        id,
        result: Some(json!({ "resources": resources })),
        error: None,
    }
}

fn handle_resources_read(ctx: &McpContext, id: Value, params: &Value) -> RpcResponse {
    let uri = params.get("uri").and_then(|v| v.as_str()).unwrap_or("");
    let content = if uri == "memoryx://l0/identity" {
        ctx.store.render_l0_identity().map_err(|e| e.to_string())
    } else if let Some(wing) = uri.strip_prefix("memoryx://l1/brief/") {
        ctx.store
            .get_or_build_l1_brief(Some(wing), None, true)
            .map(|b| b.brief_markdown)
            .map_err(|e| e.to_string())
    } else {
        Err(format!("Unknown resource URI: {uri}"))
    };

    match content {
        Ok(text) => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({
                "contents": [{ "uri": uri, "mimeType": "text/markdown", "text": text }]
            })),
            error: None,
        },
        Err(msg) => RpcResponse {
            jsonrpc: "2.0",
            id,
            result: None,
            error: Some(json!({ "code": -32602, "message": msg })),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn mcp_exposes_three_tools_and_roundtrips_write_recall_code_resources() {
        let dir = tempdir().unwrap();
        let store = MemoryStore::open(dir.path().join("test.sqlite3")).unwrap();
        let ctx = McpContext {
            store,
            vault_dir: dir.path().join("vault"),
            default_cwd: None,
            source_host: "antigravity".to_string(),
        };

        // initialize
        let init = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}"#,
        )
        .unwrap();
        let init_v: Value = serde_json::from_str(&init).unwrap();
        assert_eq!(init_v["result"]["serverInfo"]["name"], "memoryx");

        // notification produces None
        assert!(process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#
        )
        .is_none());

        // tools/list returns exactly 3 tools
        let tools_raw = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#,
        )
        .unwrap();
        let tools_v: Value = serde_json::from_str(&tools_raw).unwrap();
        let tools = tools_v["result"]["tools"].as_array().unwrap();
        assert_eq!(tools.len(), 3);
        let names: Vec<&str> = tools.iter().map(|t| t["name"].as_str().unwrap()).collect();
        assert_eq!(names, vec!["memory_recall", "memory_write", "memory_code"]);

        // memory_write
        let w_raw = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"memory_write","arguments":{"wing":"demo-proj","hall":"pitfalls","title":"Never mutate configEditor at runtime","summary":"Use static patch file instead of runtime configEditor"}}}"#,
        )
        .unwrap();
        let w_v: Value = serde_json::from_str(&w_raw).unwrap();
        assert_eq!(w_v["result"]["isError"], false);

        // memory_recall
        let r_raw = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"memory_recall","arguments":{"wing":"demo-proj","query":"configEditor"}}}"#,
        )
        .unwrap();
        let r_v: Value = serde_json::from_str(&r_raw).unwrap();
        let r_txt = r_v["result"]["content"][0]["text"].as_str().unwrap();
        assert!(r_txt.contains("Never mutate configEditor"));
        assert!(r_txt.contains("via antigravity"));

        // memory_code
        let c_raw = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"memory_code","arguments":{"wing":"demo-proj","script":"return mem.search('configEditor', { wing: 'demo-proj' }).length;"}}}"#,
        )
        .unwrap();
        let c_v: Value = serde_json::from_str(&c_raw).unwrap();
        let payload: Value =
            serde_json::from_str(c_v["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
        assert_eq!(payload["ok"], true);
        assert_eq!(payload["value"], 1);

        // resources/list & resources/read
        let rl = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":6,"method":"resources/list"}"#,
        )
        .unwrap();
        let rl_v: Value = serde_json::from_str(&rl).unwrap();
        assert!(rl_v["result"]["resources"]
            .as_array()
            .unwrap()
            .iter()
            .any(|r| r["uri"] == "memoryx://l1/brief/demo-proj"));

        let rr = process_mcp_line(
            &ctx,
            r#"{"jsonrpc":"2.0","id":7,"method":"resources/read","params":{"uri":"memoryx://l1/brief/demo-proj"}}"#,
        )
        .unwrap();
        let rr_v: Value = serde_json::from_str(&rr).unwrap();
        assert!(rr_v["result"]["contents"][0]["text"]
            .as_str()
            .unwrap()
            .contains("L1 Project Brief"));
    }
}
