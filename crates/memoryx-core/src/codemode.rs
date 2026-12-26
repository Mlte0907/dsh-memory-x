use std::cell::RefCell;
use std::rc::Rc;
use std::time::Instant;

use boa_engine::object::ObjectInitializer;
use boa_engine::property::Attribute;
use boa_engine::{js_string, Context, JsArgs, JsError, JsValue, NativeFunction, Source};
use boa_gc::{Finalize, Trace};

use crate::storage::MemoryStore;
use crate::types::{
    CodeModeResult, Hall, MemoryStatus, MemoryXError, RecallQuery, Result, SaveMemoryInput,
};

const MAX_OUTPUT_BYTES: usize = 16 * 1024;
const LOOP_LIMIT: u64 = 15_000;
const RECURSION_LIMIT: usize = 64;

/// Compact TypeScript declaration (~360 tokens) injected into memory_code tool schema.
pub const CODE_MODE_DTS: &str = r#"declare const mem: {
  search(query: string, opts?: { wing?: string; room?: string; hall?: "atlas"|"decisions"|"pitfalls"|"golden_cases"|"profile"|"episodes"; limit?: number; include_global?: boolean; include_superseded?: boolean; min_score?: number }): Array<{ id: string; wing_slug: string; room_slug: string; hall: string; source_host: string; title: string; summary: string; body: string; keywords: string[]; cause?: string; outcome?: string; prevention?: string; drawer_id?: string; status: string; superseded_by?: string; score: number }>;
  brief(wing?: string): { wing_slug: string; brief_markdown: string; est_tokens: number };
  drawer(id: string, maxChars?: number): { id: string; wing_slug: string; source_host: string; role: string; content: string; truncated: boolean } | null;
  tunnels(memoryId: string): Array<{ id: string; from_memory_id: string; to_memory_id: string; relation: string; note?: string }>;
  timeline(opts?: { wing?: string; hall?: string; limit?: number }): Array<{ id: string; wing_slug: string; hall: string; source_host: string; title: string; summary: string; status: string; updated_at: string }>;
  wings(): Array<{ slug: string; name: string; repo_remote?: string; root_path?: string }>;
  stats(): { wings_count: number; drawers_count: number; active_memories_count: number; superseded_memories_count: number; tunnels_count: number; est_tokens_saved: number };
  save(input: { hall: string; title: string; summary: string; body?: string; wing?: string; room?: string; source_host?: string; keywords?: string[]; cause?: string; outcome?: string; prevention?: string; supersedes_id?: string }): { id: string; wing_slug: string; hall: string; source_host: string; title: string };
};"#;

#[derive(Clone)]
struct SandboxHandle {
    store_ptr: usize,
    default_wing: Option<String>,
    allow_write: bool,
    logs: Rc<RefCell<Vec<String>>>,
}

// SAFETY: SandboxHandle only stores a raw pointer valid for the synchronous `run_code` call
// and an Rc<RefCell<Vec<String>>> with no JS heap references (`JsValue`s).
unsafe impl Trace for SandboxHandle {
    boa_gc::empty_trace!();
}

impl Finalize for SandboxHandle {}

impl SandboxHandle {
    fn store(&self) -> &MemoryStore {
        // SAFETY: `store` is borrowed exclusively for the duration of `run_code`
        // and the `boa_engine::Context` is dropped before `run_code` returns.
        unsafe { &*(self.store_ptr as *const MemoryStore) }
    }
}

fn js_to_json(val: &JsValue, ctx: &mut Context) -> serde_json::Value {
    match val.to_json(ctx) {
        Ok(Some(v)) => v,
        Ok(None) => serde_json::Value::Null,
        Err(_) => serde_json::Value::String(val.display().to_string()),
    }
}

fn json_to_js(val: &serde_json::Value, ctx: &mut Context) -> boa_engine::JsResult<JsValue> {
    JsValue::from_json(val, ctx)
}

fn make_err(msg: impl Into<String>) -> JsError {
    JsError::from_opaque(JsValue::from(js_string!(msg.into())))
}

pub fn run_code(
    store: &MemoryStore,
    script: &str,
    default_wing: Option<&str>,
    allow_write: bool,
) -> Result<CodeModeResult> {
    let start = Instant::now();
    let trimmed = script.trim();
    if trimmed.is_empty() {
        return Err(MemoryXError::InvalidArg("script must not be empty".to_string()));
    }

    let logs = Rc::new(RefCell::new(Vec::new()));
    let handle = SandboxHandle {
        store_ptr: store as *const MemoryStore as usize,
        default_wing: default_wing.map(ToOwned::to_owned),
        allow_write,
        logs: logs.clone(),
    };

    let mut ctx = Context::default();
    ctx.runtime_limits_mut().set_loop_iteration_limit(LOOP_LIMIT);
    ctx.runtime_limits_mut().set_recursion_limit(RECURSION_LIMIT);

    // Register console.log
    let log_handle = handle.clone();
    let log_fn = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            let parts: Vec<String> = args
                .iter()
                .map(|a| a.to_string(ctx).map(|s| s.to_std_string_escaped()).unwrap_or_default())
                .collect();
            let mut l = cap.logs.borrow_mut();
            if l.len() < 32 {
                l.push(parts.join(" "));
            }
            Ok(JsValue::undefined())
        },
        log_handle,
    );
    let console_obj = ObjectInitializer::new(&mut ctx)
        .function(log_fn, js_string!("log"), 1)
        .build();
    ctx.register_global_property(js_string!("console"), console_obj, Attribute::READONLY)
        .map_err(|e| MemoryXError::Sandbox(e.to_string()))?;

    // Build `mem` host object
    let mem_search = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            let query_str = args
                .get_or_undefined(0)
                .to_string(ctx)?
                .to_std_string_escaped();
            let opts_json = if args.len() > 1 && !args.get_or_undefined(1).is_undefined() {
                js_to_json(args.get_or_undefined(1), ctx)
            } else {
                serde_json::json!({})
            };

            let wing_slug = opts_json
                .get("wing")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned)
                .or_else(|| cap.default_wing.clone());
            let room_slug = opts_json
                .get("room")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned);
            let hall = opts_json
                .get("hall")
                .and_then(|v| v.as_str())
                .map(Hall::from_str)
                .transpose()
                .map_err(|e| make_err(e.to_string()))?;
            let limit = opts_json
                .get("limit")
                .and_then(|v| v.as_u64())
                .map(|n| n as usize);
            let include_global = opts_json.get("include_global").and_then(|v| v.as_bool());
            let include_superseded = opts_json.get("include_superseded").and_then(|v| v.as_bool());
            let min_score = opts_json.get("min_score").and_then(|v| v.as_f64());

            let hits = cap
                .store()
                .recall(&RecallQuery {
                    query: query_str,
                    wing_slug,
                    cwd: None,
                    room_slug,
                    hall,
                    limit,
                    include_global,
                    include_superseded,
                    min_score,
                    query_embedding: None,
                })
                .map_err(|e| make_err(e.to_string()))?;

            let mapped: Vec<serde_json::Value> = hits
                .into_iter()
                .map(|h| {
                    let mut v = serde_json::to_value(&h.memory).unwrap_or(serde_json::Value::Null);
                    if let Some(obj) = v.as_object_mut() {
                        obj.insert("score".to_string(), serde_json::json!(h.score));
                    }
                    v
                })
                .collect();

            json_to_js(&serde_json::Value::Array(mapped), ctx)
        },
        handle.clone(),
    );

    let mem_brief = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            let wing = if args.len() > 0 && !args.get_or_undefined(0).is_undefined() {
                Some(args.get_or_undefined(0).to_string(ctx)?.to_std_string_escaped())
            } else {
                cap.default_wing.clone()
            };
            let brief = cap
                .store()
                .get_or_build_l1_brief(wing.as_deref(), None, false)
                .map_err(|e| make_err(e.to_string()))?;
            let v = serde_json::to_value(&brief).unwrap_or(serde_json::Value::Null);
            json_to_js(&v, ctx)
        },
        handle.clone(),
    );

    let mem_drawer = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            let id = args
                .get_or_undefined(0)
                .to_string(ctx)?
                .to_std_string_escaped();
            let max_chars = if args.len() > 1 && !args.get_or_undefined(1).is_undefined() {
                args.get_or_undefined(1).to_number(ctx)? as usize
            } else {
                2000
            };
            let drawer = cap
                .store()
                .get_drawer(&id)
                .map_err(|e| make_err(e.to_string()))?;
            match drawer {
                Some(d) => {
                    let total_chars = d.content.chars().count();
                    let truncated = total_chars > max_chars;
                    let content_raw: String = d.content.chars().take(max_chars).collect();
                    let fenced = crate::guard::fence_untrusted_raw(&d.id, &d.source_host, &content_raw);
                    let v = serde_json::json!({
                        "id": d.id,
                        "wing_slug": d.wing_slug,
                        "room_slug": d.room_slug,
                        "source_host": d.source_host,
                        "role": d.role,
                        "content": fenced,
                        "truncated": truncated,
                    });
                    json_to_js(&v, ctx)
                }
                None => Ok(JsValue::null()),
            }
        },
        handle.clone(),
    );

    let mem_tunnels = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            let id = args
                .get_or_undefined(0)
                .to_string(ctx)?
                .to_std_string_escaped();
            let tunnels = cap
                .store()
                .get_tunnels_for(&id)
                .map_err(|e| make_err(e.to_string()))?;
            let v = serde_json::to_value(&tunnels).unwrap_or(serde_json::Value::Array(vec![]));
            json_to_js(&v, ctx)
        },
        handle.clone(),
    );

    let mem_timeline = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            let opts = if args.len() > 0 && !args.get_or_undefined(0).is_undefined() {
                js_to_json(args.get_or_undefined(0), ctx)
            } else {
                serde_json::json!({})
            };
            let wing = opts
                .get("wing")
                .and_then(|v| v.as_str())
                .map(ToOwned::to_owned)
                .or_else(|| cap.default_wing.clone());
            let hall = opts
                .get("hall")
                .and_then(|v| v.as_str())
                .map(Hall::from_str)
                .transpose()
                .map_err(|e| make_err(e.to_string()))?;
            let limit = opts
                .get("limit")
                .and_then(|v| v.as_u64())
                .map(|n| (n as usize).clamp(1, 100))
                .unwrap_or(20);
            let cards = cap
                .store()
                .list_memories(wing.as_deref(), hall, Some(MemoryStatus::Active), limit)
                .map_err(|e| make_err(e.to_string()))?;
            let v = serde_json::to_value(&cards).unwrap_or(serde_json::Value::Array(vec![]));
            json_to_js(&v, ctx)
        },
        handle.clone(),
    );

    let mem_wings = NativeFunction::from_copy_closure_with_captures(
        |_this, _args, cap, ctx| {
            let wings = cap
                .store()
                .list_wings()
                .map_err(|e| make_err(e.to_string()))?;
            let v = serde_json::to_value(&wings).unwrap_or(serde_json::Value::Array(vec![]));
            json_to_js(&v, ctx)
        },
        handle.clone(),
    );

    let mem_stats = NativeFunction::from_copy_closure_with_captures(
        |_this, _args, cap, ctx| {
            let stats = cap
                .store()
                .get_stats()
                .map_err(|e| make_err(e.to_string()))?;
            let v = serde_json::to_value(&stats).unwrap_or(serde_json::Value::Null);
            json_to_js(&v, ctx)
        },
        handle.clone(),
    );

    let mem_save = NativeFunction::from_copy_closure_with_captures(
        |_this, args, cap, ctx| {
            if !cap.allow_write {
                return Err(make_err("mem.save is disabled in read-only mode"));
            }
            let obj = js_to_json(args.get_or_undefined(0), ctx);
            let hall_s = obj
                .get("hall")
                .and_then(|v| v.as_str())
                .ok_or_else(|| make_err("save.hall is required"))?;
            let hall = Hall::from_str(hall_s).map_err(|e| make_err(e.to_string()))?;
            let title = obj
                .get("title")
                .and_then(|v| v.as_str())
                .ok_or_else(|| make_err("save.title is required"))?
                .to_string();
            let summary = obj
                .get("summary")
                .and_then(|v| v.as_str())
                .ok_or_else(|| make_err("save.summary is required"))?
                .to_string();

            let keywords = obj.get("keywords").and_then(|v| v.as_array()).map(|arr| {
                arr.iter()
                    .filter_map(|x| x.as_str().map(ToOwned::to_owned))
                    .collect::<Vec<_>>()
            });

            let saved = cap
                .store()
                .save_memory(SaveMemoryInput {
                    wing_slug: obj
                        .get("wing")
                        .and_then(|v| v.as_str())
                        .map(ToOwned::to_owned)
                        .or_else(|| cap.default_wing.clone()),
                    cwd: None,
                    room_slug: obj
                        .get("room")
                        .and_then(|v| v.as_str())
                        .map(ToOwned::to_owned),
                    hall,
                    title,
                    summary,
                    body: obj.get("body").and_then(|v| v.as_str()).map(ToOwned::to_owned),
                    keywords,
                    cause: obj.get("cause").and_then(|v| v.as_str()).map(ToOwned::to_owned),
                    outcome: obj.get("outcome").and_then(|v| v.as_str()).map(ToOwned::to_owned),
                    prevention: obj
                        .get("prevention")
                        .and_then(|v| v.as_str())
                        .map(ToOwned::to_owned),
                    drawer_id: None,
                    source_host: Some(
                        obj.get("source_host")
                            .and_then(|v| v.as_str())
                            .map(ToOwned::to_owned)
                            .unwrap_or_else(|| "code-mode".to_string()),
                    ),
                    session_id: None,
                    importance: None,
                    confidence: None,
                    supersedes_id: obj
                        .get("supersedes_id")
                        .and_then(|v| v.as_str())
                        .map(ToOwned::to_owned),
                    external_embedding: None,
                    stale_after: None,
                    sources: None,
                    trust_tier: None,
                })
                .map_err(|e| make_err(e.to_string()))?;

            let v = serde_json::json!({
                "id": saved.id,
                "wing_slug": saved.wing_slug,
                "hall": saved.hall,
                "source_host": saved.source_host,
                "title": saved.title,
            });
            json_to_js(&v, ctx)
        },
        handle,
    );

    let mem_obj = ObjectInitializer::new(&mut ctx)
        .function(mem_search, js_string!("search"), 2)
        .function(mem_brief, js_string!("brief"), 1)
        .function(mem_drawer, js_string!("drawer"), 2)
        .function(mem_tunnels, js_string!("tunnels"), 1)
        .function(mem_timeline, js_string!("timeline"), 1)
        .function(mem_wings, js_string!("wings"), 0)
        .function(mem_stats, js_string!("stats"), 0)
        .function(mem_save, js_string!("save"), 1)
        .build();

    ctx.register_global_property(js_string!("mem"), mem_obj, Attribute::READONLY)
        .map_err(|e| MemoryXError::Sandbox(e.to_string()))?;

    // Support both explicit `return ...;` blocks and bare expressions.
    let wrapped = if trimmed.contains("return ") {
        format!("(function() {{\n{trimmed}\n}})()")
    } else {
        format!("(function() {{\nreturn ({trimmed});\n}})()")
    };

    let eval_res = match ctx.eval(Source::from_bytes(wrapped.as_bytes())) {
        Ok(val) => Ok(val),
        Err(first_err) => {
            if !trimmed.contains("return ") {
                let fallback = format!("(function() {{\n{trimmed}\n}})()");
                ctx.eval(Source::from_bytes(fallback.as_bytes()))
                    .map_err(|_| first_err)
            } else {
                Err(first_err)
            }
        }
    };

    let elapsed_ms = start.elapsed().as_millis() as u64;
    let captured_logs = logs.borrow().clone();

    match eval_res {
        Ok(js_val) => {
            let mut json_val = js_to_json(&js_val, &mut ctx);
            let serialized = serde_json::to_string(&json_val)?;
            let mut truncated = false;
            if serialized.len() > MAX_OUTPUT_BYTES {
                truncated = true;
                let preview: String = serialized.chars().take(MAX_OUTPUT_BYTES).collect();
                json_val = serde_json::json!({
                    "truncated": true,
                    "original_bytes": serialized.len(),
                    "preview": preview,
                });
            }
            Ok(CodeModeResult {
                ok: true,
                value: json_val,
                logs: captured_logs,
                truncated,
                elapsed_ms,
            })
        }
        Err(err) => Ok(CodeModeResult {
            ok: false,
            value: serde_json::json!({ "error": err.to_string() }),
            logs: captured_logs,
            truncated: false,
            elapsed_ms,
        }),
    }
}
