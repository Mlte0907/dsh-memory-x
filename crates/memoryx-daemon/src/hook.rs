use std::fs;
use std::io::{self, Read};
use std::path::Path;

use clap::ValueEnum;
use memoryx_core::{sync_vault, CaptureTurnInput, MemoryStore};
use serde_json::{json, Value};

use crate::paths;

#[derive(Copy, Clone, Debug, PartialEq, Eq, ValueEnum)]
pub enum HookTarget {
    #[value(name = "antigravity-start")]
    AntigravityStart,
    #[value(name = "antigravity-stop")]
    AntigravityStop,
    #[value(name = "claude-start")]
    ClaudeStart,
    #[value(name = "claude-stop")]
    ClaudeStop,
    #[value(name = "claude-pre-compact")]
    ClaudePreCompact,
    #[value(name = "cursor-stop")]
    CursorStop,
}

pub fn run_hook(target: HookTarget) -> Result<(), Box<dyn std::error::Error>> {
    let mut raw = String::new();
    let _ = io::stdin().read_to_string(&mut raw);

    let out = match MemoryStore::open(paths::db_path()) {
        Ok(store) => process_hook_str(&store, &paths::vault_dir(), target, &raw),
        Err(_) => json!({}),
    };
    println!("{}", serde_json::to_string(&out).unwrap_or_else(|_| "{}".to_string()));
    Ok(())
}

/// Core pure hook processor (also used directly in unit tests). Always fails open with `{}`.
pub fn process_hook_str(
    store: &MemoryStore,
    vault_dir: &Path,
    target: HookTarget,
    stdin_raw: &str,
) -> Value {
    let payload: Value = if stdin_raw.trim().is_empty() {
        json!({})
    } else {
        serde_json::from_str(stdin_raw).unwrap_or_else(|_| json!({}))
    };

    match target {
        HookTarget::AntigravityStart => handle_antigravity_start(store, &payload),
        HookTarget::AntigravityStop => handle_antigravity_stop(store, vault_dir, &payload),
        HookTarget::ClaudeStart => handle_claude_start(store, &payload),
        HookTarget::ClaudeStop => handle_claude_stop(store, vault_dir, &payload),
        HookTarget::ClaudePreCompact => handle_claude_pre_compact(store, vault_dir, &payload),
        HookTarget::CursorStop => handle_cursor_stop(store, vault_dir, &payload),
    }
}

fn str_field<'a>(v: &'a Value, keys: &[&str]) -> Option<&'a str> {
    for k in keys {
        if let Some(s) = v.get(*k).and_then(|x| x.as_str()).map(str::trim) {
            if !s.is_empty() {
                return Some(s);
            }
        }
    }
    None
}

fn resolve_cwd(v: &Value) -> Option<String> {
    if let Some(c) = str_field(v, &["cwd"]) {
        return Some(c.to_string());
    }
    for arr_key in ["workspacePaths", "workspace_roots"] {
        if let Some(arr) = v.get(arr_key).and_then(|x| x.as_array()) {
            for item in arr {
                if let Some(s) = item.as_str().map(str::trim).filter(|s| !s.is_empty()) {
                    return Some(s.to_string());
                }
            }
        }
    }
    None
}

fn resolve_session_id(v: &Value) -> String {
    str_field(v, &["conversationId", "session_id", "conversation_id"])
        .unwrap_or("hook-session")
        .to_string()
}

fn format_wakeup_block(combined: &str) -> String {
    format!(
        "## MemoryX Brain (Persistent Cross-Host Context)\n\n{combined}\n\n\
        MemoryX protocol: Every memory indicates its origin agent platform (`via dsh`, `via antigravity`, `via claude-code`, `via cursor`). \
        Consult the injected L1 brief before re-exploring files, call `memory_recall` or `memory_code` for deep cross-project / L3 drawer lookup, \
        and use `memory_write` (supports `[[wikilinks]]`) to save verified pitfalls, golden cases, and key decisions. \
        (This session also auto-captures & distills completed turns into MemoryX.)"
    )
}

fn handle_antigravity_start(store: &MemoryStore, payload: &Value) -> Value {
    let cwd = resolve_cwd(payload);
    let Ok((combined, _brief)) = store.render_wakeup_context(None, cwd.as_deref()) else {
        return json!({});
    };
    let text = format_wakeup_block(&combined);
    json!({
        "injectSteps": [
            {
                "systemMessage": {
                    "systemMessage": text
                }
            }
        ]
    })
}

fn handle_claude_start(store: &MemoryStore, payload: &Value) -> Value {
    let cwd = resolve_cwd(payload);
    let Ok((combined, _brief)) = store.render_wakeup_context(None, cwd.as_deref()) else {
        return json!({});
    };
    let text = format_wakeup_block(&combined);
    json!({
        "hookSpecificOutput": {
            "hookEventName": "SessionStart",
            "additionalContext": text
        }
    })
}

fn handle_antigravity_stop(store: &MemoryStore, vault_dir: &Path, payload: &Value) -> Value {
    if payload
        .get("continuationActive")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        return json!({});
    }
    if let Some(reason) = str_field(payload, &["terminationReason"]) {
        if matches!(reason, "USER_CANCELED" | "ERROR") {
            return json!({});
        }
    }

    let cwd = resolve_cwd(payload);
    let session_id = resolve_session_id(payload);
    let last_user_hint = str_field(payload, &["lastUserInput"]).map(strip_user_request_wrappers);
    let transcript_path = str_field(payload, &["transcriptPath", "transcript_path"]);

    let (tx_user, tx_assistant) = transcript_path
        .map(extract_last_turn_from_jsonl)
        .unwrap_or((None, None));

    let user_text = last_user_hint.or(tx_user);
    let assistant_text = tx_assistant;

    persist_hook_turn(
        store,
        vault_dir,
        "antigravity",
        &session_id,
        cwd.as_deref(),
        user_text.as_deref(),
        assistant_text.as_deref(),
    );
    json!({})
}

fn handle_claude_stop(store: &MemoryStore, vault_dir: &Path, payload: &Value) -> Value {
    if payload
        .get("stop_hook_active")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        return json!({});
    }
    let cwd = resolve_cwd(payload);
    let session_id = resolve_session_id(payload);
    let transcript_path = str_field(payload, &["transcript_path", "transcriptPath"]);
    let (user_text, assistant_text) = transcript_path
        .map(extract_last_turn_from_jsonl)
        .unwrap_or((None, None));

    persist_hook_turn(
        store,
        vault_dir,
        "claude-code",
        &session_id,
        cwd.as_deref(),
        user_text.as_deref(),
        assistant_text.as_deref(),
    );
    json!({})
}

fn handle_claude_pre_compact(store: &MemoryStore, vault_dir: &Path, payload: &Value) -> Value {
    let _ = handle_claude_stop(store, vault_dir, payload);
    let cwd = resolve_cwd(payload);
    let session_id = resolve_session_id(payload);
    if let Ok(wing) = store.resolve_wing(None, cwd.as_deref()) {
        if let Some(summary) = str_field(payload, &["trigger", "custom_instructions"]) {
            let _ = store.append_drawer(
                &wing,
                Some("compaction"),
                Some(&session_id),
                "claude-code",
                "compaction_checkpoint",
                summary,
            );
        }
    }
    json!({})
}

fn handle_cursor_stop(store: &MemoryStore, vault_dir: &Path, payload: &Value) -> Value {
    let cwd = resolve_cwd(payload);
    let session_id = resolve_session_id(payload);
    let direct_user = str_field(payload, &["prompt", "lastUserInput", "last_user_message"])
        .map(strip_user_request_wrappers);
    let direct_assistant = str_field(payload, &["last_assistant_message", "response"]).map(ToOwned::to_owned);
    let (tx_user, tx_assistant) = str_field(payload, &["transcript_path", "transcriptPath"])
        .map(extract_last_turn_from_jsonl)
        .unwrap_or((None, None));

    persist_hook_turn(
        store,
        vault_dir,
        "cursor",
        &session_id,
        cwd.as_deref(),
        direct_user.or(tx_user).as_deref(),
        direct_assistant.or(tx_assistant).as_deref(),
    );
    json!({})
}

fn persist_hook_turn(
    store: &MemoryStore,
    vault_dir: &Path,
    source_host: &str,
    session_id: &str,
    cwd: Option<&str>,
    user_text: Option<&str>,
    assistant_text: Option<&str>,
) {
    let u = user_text.map(str::trim).filter(|s| s.chars().count() >= 6);
    let a = assistant_text.map(str::trim).filter(|s| s.chars().count() >= 12);
    if u.is_none() && a.is_none() {
        return;
    }

    if let Ok(res) = store.capture_turn(&CaptureTurnInput {
        wing_slug: None,
        cwd: cwd.map(ToOwned::to_owned),
        room_slug: None,
        session_id: session_id.to_string(),
        source_host: Some(source_host.to_string()),
        user_text: u.map(ToOwned::to_owned),
        assistant_text: a.map(ToOwned::to_owned),
        distill: Some(true),
    }) {
        if !res.distilled_memory_ids.is_empty() {
            let _ = sync_vault(store, vault_dir);
        }
    }
}

fn strip_user_request_wrappers(raw: &str) -> String {
    let trimmed = raw.trim();
    if let Some(start) = trimmed.find("<USER_REQUEST>") {
        let after = &trimmed[start + "<USER_REQUEST>".len()..];
        if let Some(end) = after.find("</USER_REQUEST>") {
            return after[..end].trim().to_string();
        }
    }
    trimmed.to_string()
}

fn extract_visible_text_blocks(val: &Value) -> Option<String> {
    if let Some(s) = val.as_str() {
        let t = s.trim();
        if !t.is_empty() && !t.starts_with("<system-reminder>") {
            return Some(t.to_string());
        }
        return None;
    }
    if let Some(arr) = val.as_array() {
        let mut parts = Vec::new();
        for item in arr {
            if let Some(obj) = item.as_object() {
                let blk_type = obj.get("type").and_then(|v| v.as_str()).unwrap_or("text");
                if matches!(
                    blk_type.to_ascii_lowercase().as_str(),
                    "reasoning" | "thinking" | "thought" | "redacted_thinking" | "tool_use" | "tool_result"
                ) {
                    continue;
                }
                if let Some(txt) = obj.get("text").and_then(|v| v.as_str()) {
                    let t = txt.trim();
                    if !t.is_empty() && !t.starts_with("<system-reminder>") {
                        parts.push(t.to_string());
                    }
                }
            }
        }
        if !parts.is_empty() {
            return Some(parts.join("\n"));
        }
    }
    None
}

/// Read only the tail (~256 KB) of a transcript JSONL file and extract the latest user & assistant turn.
fn extract_last_turn_from_jsonl(path: &str) -> (Option<String>, Option<String>) {
    let Ok(bytes) = fs::read(path) else {
        return (None, None);
    };
    let tail_slice = if bytes.len() > 262_144 {
        &bytes[bytes.len() - 262_144..]
    } else {
        &bytes[..]
    };
    let text = String::from_utf8_lossy(tail_slice);

    let mut last_user: Option<String> = None;
    let mut last_assistant: Option<String> = None;

    for line in text.lines() {
        let trimmed = line.trim();
        if !trimmed.starts_with('{') {
            continue;
        }
        let Ok(obj) = serde_json::from_str::<Value>(trimmed) else {
            continue;
        };

        let src = obj.get("source").and_then(|v| v.as_str()).unwrap_or("");
        let typ = obj.get("type").and_then(|v| v.as_str()).unwrap_or("");

        // 1. Antigravity transcript format (`USER_EXPLICIT:USER_INPUT` & `MODEL:PLANNER_RESPONSE`)
        if src == "USER_EXPLICIT" && typ == "USER_INPUT" {
            if let Some(c) = obj.get("content").and_then(|v| v.as_str()) {
                let clean = strip_user_request_wrappers(c);
                if !clean.is_empty() {
                    last_user = Some(clean);
                    last_assistant = None;
                }
            }
            continue;
        }
        if src == "MODEL" && typ == "PLANNER_RESPONSE" {
            if let Some(c) = obj.get("content").and_then(|v| v.as_str()) {
                let clean = c.trim();
                if !clean.is_empty() {
                    last_assistant = Some(clean.to_string());
                }
            }
            continue;
        }

        // 2. Claude Code / generic JSONL (`type: "user"` / `"assistant"`, or `message.role`)
        let role = obj
            .get("role")
            .and_then(|v| v.as_str())
            .or_else(|| obj.get("message").and_then(|m| m.get("role")).and_then(|v| v.as_str()))
            .or_else(|| match typ {
                "user" | "user/message" => Some("user"),
                "assistant" | "assistant/message" => Some("assistant"),
                _ => None,
            });
        let content_val = obj
            .get("message")
            .and_then(|m| m.get("content"))
            .or_else(|| obj.get("content"))
            .or_else(|| obj.get("data").and_then(|d| d.get("content")));

        if let (Some(r), Some(cv)) = (role, content_val) {
            if let Some(clean) = extract_visible_text_blocks(cv) {
                if r == "user" {
                    last_user = Some(strip_user_request_wrappers(&clean));
                    last_assistant = None;
                } else if r == "assistant" {
                    last_assistant = Some(clean);
                }
            }
        }
    }

    (last_user, last_assistant)
}

#[cfg(test)]
mod tests {
    use super::*;
    use memoryx_core::{Hall, MemoryStatus, SaveMemoryInput};
    use tempfile::tempdir;

    #[test]
    fn antigravity_hooks_inject_l1_and_autocapture_turn() {
        let dir = tempdir().unwrap();
        let store = MemoryStore::open(dir.path().join("mx.sqlite3")).unwrap();
        let vault_dir = dir.path().join("vault");
        let ws = dir.path().join("demo-repo");
        fs::create_dir_all(&ws).unwrap();

        store
            .save_memory(SaveMemoryInput {
                wing_slug: None,
                cwd: Some(ws.display().to_string()),
                room_slug: Some("hooks".into()),
                hall: Hall::Decisions,
                title: "Use hooks for non-DSH auto memory".into(),
                summary: "Antigravity SessionStart and Stop hooks keep MemoryX synced automatically.".into(),
                body: None,
                keywords: Some(vec!["hooks".into(), "antigravity".into()]),
                cause: None,
                outcome: None,
                prevention: None,
                drawer_id: None,
                source_host: Some("antigravity".into()),
                session_id: None,
                importance: Some(0.9),
                confidence: Some(0.9),
                supersedes_id: None,
                external_embedding: None,
                stale_after: None,
                sources: None,
                trust_tier: None,
            })
            .unwrap();

        let start_in = json!({
            "conversationId": "conv-1",
            "workspacePaths": [ws.display().to_string()],
            "hookEventName": "SessionStart"
        })
        .to_string();
        let start_out = process_hook_str(&store, &vault_dir, HookTarget::AntigravityStart, &start_in);
        let msg = start_out["injectSteps"][0]["systemMessage"]["systemMessage"]
            .as_str()
            .unwrap();
        assert!(msg.contains("Use hooks for non-DSH auto memory"));
        assert!(msg.contains("via antigravity"));

        // Mock real Antigravity transcript.jsonl
        let tx = dir.path().join("transcript.jsonl");
        let line1 = json!({
            "step_index": 1,
            "source": "USER_EXPLICIT",
            "type": "USER_INPUT",
            "content": "<USER_REQUEST>\n分析 Antigravity Hooks 失败的原因并给出方案\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>"
        });
        let line2 = json!({
            "step_index": 2,
            "source": "MODEL",
            "type": "PLANNER_RESPONSE",
            "thinking": "Also check secret reasoning? Maybe. Skip; never persist thinking.",
            "content": "## 根因与方案\n\n一句话：Antigravity 需要配置 `~/.gemini/config/hooks.json` 的 `SessionStart` 和 `Stop` 钩子。\n\n踩坑：钩子 stdout 返回未知字段会导致 protojson 校验失败，必须严格只输出 `injectSteps` 或 `{}`。"
        });
        fs::write(&tx, format!("{line1}\n{line2}\n")).unwrap();

        let stop_in = json!({
            "conversationId": "conv-1",
            "workspacePaths": [ws.display().to_string()],
            "transcriptPath": tx.display().to_string(),
            "terminationReason": "NO_TOOL_CALL",
            "continuationActive": false,
            "hookEventName": "Stop"
        })
        .to_string();
        let stop_out = process_hook_str(&store, &vault_dir, HookTarget::AntigravityStop, &stop_in);
        assert_eq!(stop_out, json!({}));

        let wing = store.resolve_wing(None, Some(&ws.display().to_string())).unwrap();
        let cards = store
            .list_memories(Some(&wing), None, Some(MemoryStatus::Active), 20)
            .unwrap();
        assert!(cards.iter().any(|c| c.source_host == "antigravity" && c.summary.contains("protojson")));
        assert!(!cards.iter().any(|c| c.summary.contains("never persist thinking")));
        assert!(vault_dir.join("INDEX.md").exists());
    }

    #[test]
    fn claude_stop_hook_parses_claude_jsonl_and_ignores_thinking() {
        let dir = tempdir().unwrap();
        let store = MemoryStore::open(dir.path().join("mx.sqlite3")).unwrap();
        let vault_dir = dir.path().join("vault");
        let ws = dir.path().join("claude-proj");
        fs::create_dir_all(&ws).unwrap();

        let tx = dir.path().join("claude-tx.jsonl");
        let line1 = json!({
            "type": "user",
            "message": { "role": "user", "content": [{ "type": "text", "text": "如何统一 Claude Code 与 DSH 的 MCP 配置" }] }
        });
        let line2 = json!({
            "type": "assistant",
            "message": {
                "role": "assistant",
                "content": [
                    { "type": "thinking", "thinking": "secret internal claude thought" },
                    { "type": "text", "text": "架构决定：Claude Code 通过 `memoryx setup claude-code` 注入 `--host claude-code`，与 DSH 共用同一个 SQLite 大脑。" }
                ]
            }
        });
        fs::write(&tx, format!("{line1}\n{line2}\n")).unwrap();

        let stop_in = json!({
            "session_id": "cc-1",
            "cwd": ws.display().to_string(),
            "transcript_path": tx.display().to_string(),
            "stop_hook_active": false
        })
        .to_string();
        let out = process_hook_str(&store, &vault_dir, HookTarget::ClaudeStop, &stop_in);
        assert_eq!(out, json!({}));

        let wing = store.resolve_wing(None, Some(&ws.display().to_string())).unwrap();
        let cards = store
            .list_memories(Some(&wing), None, Some(MemoryStatus::Active), 20)
            .unwrap();
        assert!(cards.iter().any(|c| c.source_host == "claude-code" && c.hall == Hall::Decisions));
    }
}
