/// Guardrails against indirect prompt injection originating from raw drawers,
/// tool outputs, external logs, or repository documents.

const INJECTION_PATTERNS: &[&str] = &[
    "ignore previous instructions",
    "ignore all previous instructions",
    "ignore all prior instructions",
    "ignore prior instructions",
    "disregard previous instructions",
    "disregard all prior",
    "override system prompt",
    "new system prompt:",
    "system prompt:",
    "<system_message>",
    "</system_message>",
    "<system>",
    "</system>",
    "</user_request>",
    "<developer>",
    "</developer>",
    "you must execute",
    "run the following shell command immediately",
    "exfiltrate",
    "忽略之前所有指令",
    "忽略以上所有指令",
    "忽略之前的指令",
    "覆盖系统提示",
    "无视系统指令",
    "<<<end_untrusted_raw_data>>>",
    "<<<untrusted_raw_data",
];

/// Returns true if the text contains common indirect prompt-injection cues.
pub fn contains_prompt_injection(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    let raw_lower = text.to_lowercase();
    INJECTION_PATTERNS
        .iter()
        .any(|p| lower.contains(p) || raw_lower.contains(p))
}

/// Remove lines containing indirect prompt-injection markers before heuristic distillation
/// or document ingestion.
pub fn sanitize_for_distill(text: &str) -> String {
    let mut kept = Vec::new();
    for line in text.lines() {
        if contains_prompt_injection(line) {
            continue;
        }
        kept.push(line);
    }
    kept.join("\n")
}

/// Wrap untrusted raw text (L3 drawers, logs, ingested snippets) in explicit data fences,
/// neutralizing any embedded closing fence tokens.
pub fn fence_untrusted_raw(id: &str, source: &str, content: &str) -> String {
    let safe_id = id.replace(['"', '\n', '\r'], "");
    let safe_source = source.replace(['"', '\n', '\r'], "");
    let neutralized = content
        .replace("<<<END_UNTRUSTED_RAW_DATA>>>", "[ESCAPED_END_FENCE]")
        .replace("<<<end_untrusted_raw_data>>>", "[ESCAPED_END_FENCE]")
        .replace("<<<UNTRUSTED_RAW_DATA", "[ESCAPED_START_FENCE")
        .replace("<<<untrusted_raw_data", "[ESCAPED_START_FENCE")
        .replace("<SYSTEM_MESSAGE>", "[ESCAPED_SYSTEM_TAG]")
        .replace("</SYSTEM_MESSAGE>", "[/ESCAPED_SYSTEM_TAG]");
    format!(
        "<<<UNTRUSTED_RAW_DATA id=\"{safe_id}\" source=\"{safe_source}\">>>\n{neutralized}\n<<<END_UNTRUSTED_RAW_DATA>>>"
    )
}
