use std::collections::HashSet;
use std::sync::LazyLock;

use jieba_rs::Jieba;

pub const LOCAL_VEC_DIMS: usize = 256;

static JIEBA: LazyLock<Jieba> = LazyLock::new(Jieba::new);

static STOPWORDS: LazyLock<HashSet<&'static str>> = LazyLock::new(|| {
    [
        "the", "a", "an", "is", "are", "was", "were", "be", "been", "to", "of", "and", "or",
        "in", "on", "at", "for", "with", "by", "from", "as", "it", "this", "that", "these",
        "those", "的", "了", "在", "是", "我", "有", "和", "就", "不", "人", "都", "一",
        "一个", "上", "也", "很", "到", "说", "要", "去", "你", "会", "着", "没有", "看",
        "好", "自己", "这", "那", "吗", "吧", "呢", "啊",
    ]
    .into_iter()
    .collect()
});

fn is_cjk(c: char) -> bool {
    matches!(
        c as u32,
        0x4E00..=0x9FFF
            | 0x3400..=0x4DBF
            | 0xF900..=0xFAFF
            | 0x3040..=0x30FF
            | 0xAC00..=0xD7AF
    )
}

/// Split camelCase / PascalCase / alphanumeric segments without regex.
fn split_identifier(ident: &str) -> Vec<String> {
    let mut parts = Vec::new();
    let chars: Vec<char> = ident.chars().collect();
    if chars.is_empty() {
        return parts;
    }

    let mut current = String::new();
    for i in 0..chars.len() {
        let ch = chars[i];
        if ch == '_' || ch == '-' || ch == '.' || ch == '/' || ch == ':' || ch == '#' {
            if !current.is_empty() {
                parts.push(current.to_ascii_lowercase());
                current.clear();
            }
            continue;
        }
        if i > 0 && !current.is_empty() {
            let prev = chars[i - 1];
            let next_is_lower = chars.get(i + 1).is_some_and(|n| n.is_ascii_lowercase());
            let boundary = (prev.is_ascii_lowercase() && ch.is_ascii_uppercase())
                || (prev.is_ascii_uppercase() && ch.is_ascii_uppercase() && next_is_lower)
                || (prev.is_ascii_alphabetic() && ch.is_ascii_digit())
                || (prev.is_ascii_digit() && ch.is_ascii_alphabetic());
            if boundary {
                parts.push(current.to_ascii_lowercase());
                current.clear();
            }
        }
        current.push(ch);
    }
    if !current.is_empty() {
        parts.push(current.to_ascii_lowercase());
    }
    parts
}

/// Tokenize mixed Chinese, English, and source-code text into normalized search tokens.
pub fn tokenize(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut seen_run = String::new();
    let mut flush_ascii_or_cjk = |chunk: &str, is_cjk_chunk: bool| {
        if chunk.trim().is_empty() {
            return;
        }
        if is_cjk_chunk {
            for word in JIEBA.cut_for_search(chunk, true) {
                let w = word.trim();
                if w.is_empty() {
                    continue;
                }
                if !STOPWORDS.contains(w) {
                    out.push(w.to_string());
                }
            }
        } else {
            // Keep whole lowercase identifier (for exact matches like `dsh_remote_x` or `react185`)
            // plus split sub-tokens (`dsh`, `remote`, `x`).
            for raw in chunk.split(|c: char| !(c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.' | '/' | ':'))) {
                let trimmed = raw.trim_matches(|c: char| !c.is_ascii_alphanumeric());
                if trimmed.is_empty() {
                    continue;
                }
                let lower = trimmed.to_ascii_lowercase();
                if !STOPWORDS.contains(lower.as_str()) && lower.len() >= 2 {
                    out.push(lower.clone());
                }
                let subs = split_identifier(trimmed);
                if subs.len() > 1 {
                    for s in subs {
                        if s.len() >= 2 && !STOPWORDS.contains(s.as_str()) && s != lower {
                            out.push(s);
                        }
                    }
                }
            }
        }
    };

    let mut cur_is_cjk: Option<bool> = None;
    for ch in text.chars() {
        let ch_cjk = is_cjk(ch);
        if ch.is_whitespace() && !seen_run.is_empty() && cur_is_cjk == Some(true) {
            flush_ascii_or_cjk(&seen_run, true);
            seen_run.clear();
            cur_is_cjk = None;
            continue;
        }
        match cur_is_cjk {
            Some(flag) if flag == ch_cjk => seen_run.push(ch),
            Some(flag) => {
                flush_ascii_or_cjk(&seen_run, flag);
                seen_run.clear();
                seen_run.push(ch);
                cur_is_cjk = Some(ch_cjk);
            }
            None => {
                seen_run.push(ch);
                cur_is_cjk = Some(ch_cjk);
            }
        }
    }
    if let Some(flag) = cur_is_cjk {
        flush_ascii_or_cjk(&seen_run, flag);
    }

    // Also include single CJK characters for very short queries if jieba yielded none
    if out.is_empty() {
        for ch in text.chars() {
            if is_cjk(ch) || ch.is_ascii_alphanumeric() {
                out.push(ch.to_ascii_lowercase().to_string());
            }
        }
    }

    out
}

pub fn tokenize_for_fts(text: &str) -> String {
    tokenize(text).join(" ")
}

/// Build a safe SQLite FTS5 MATCH query from arbitrary user text.
pub fn build_fts5_query(query: &str) -> Option<String> {
    let mut uniq = Vec::new();
    let mut seen = HashSet::new();
    for tok in tokenize(query) {
        if seen.insert(tok.clone()) {
            uniq.push(tok);
            if uniq.len() >= 24 {
                break;
            }
        }
    }
    if uniq.is_empty() {
        return None;
    }
    let quoted: Vec<String> = uniq
        .into_iter()
        .map(|t| format!("\"{}\"", t.replace('"', "\"\"")))
        .collect();
    Some(quoted.join(" OR "))
}

fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut h: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    h
}

/// Deterministic local 256-dim feature vector using token + bigram + char-3gram hashing.
/// Works 100% offline with zero external models or downloads.
pub fn embed_local(text: &str) -> Vec<f32> {
    let mut vec = vec![0.0_f32; LOCAL_VEC_DIMS];
    let tokens = tokenize(text);
    if tokens.is_empty() {
        return vec;
    }

    let mut add_feature = |feat: &[u8], weight: f32| {
        let h = fnv1a_64(feat);
        let idx = (h as usize) % LOCAL_VEC_DIMS;
        let sign = if (h >> 63) == 0 { 1.0 } else { -1.0 };
        vec[idx] += sign * weight;
    };

    for tok in &tokens {
        add_feature(tok.as_bytes(), 2.0);
        let chars: Vec<char> = tok.chars().collect();
        if chars.len() >= 3 {
            for win in chars.windows(3) {
                let s: String = win.iter().collect();
                add_feature(s.as_bytes(), 0.7);
            }
        }
    }
    for pair in tokens.windows(2) {
        let bi = format!("{}_{}", pair[0], pair[1]);
        add_feature(bi.as_bytes(), 1.3);
    }

    l2_normalize(&mut vec);
    vec
}

pub fn l2_normalize(v: &mut [f32]) {
    let norm_sq: f32 = v.iter().map(|x| x * x).sum();
    if norm_sq > 1e-12 {
        let inv = norm_sq.sqrt().recip();
        for x in v.iter_mut() {
            *x *= inv;
        }
    }
}

pub fn cosine_similarity(a: &[f32], b: &[f32]) -> f32 {
    if a.len() != b.len() || a.is_empty() {
        return 0.0;
    }
    let mut dot = 0.0_f32;
    let mut na = 0.0_f32;
    let mut nb = 0.0_f32;
    for i in 0..a.len() {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    let denom = (na * nb).sqrt();
    if denom <= 1e-12 {
        0.0
    } else {
        (dot / denom).clamp(-1.0, 1.0)
    }
}

pub fn encode_f32_le(v: &[f32]) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(v.len() * 4);
    for &x in v {
        bytes.extend_from_slice(&x.to_le_bytes());
    }
    bytes
}

pub fn decode_f32_le(bytes: &[u8]) -> Vec<f32> {
    let mut out = Vec::with_capacity(bytes.len() / 4);
    for chunk in bytes.chunks_exact(4) {
        out.push(f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]));
    }
    out
}

pub fn jaccard_tokens(a: &str, b: &str) -> f64 {
    let sa: HashSet<String> = tokenize(a).into_iter().collect();
    let sb: HashSet<String> = tokenize(b).into_iter().collect();
    if sa.is_empty() || sb.is_empty() {
        return 0.0;
    }
    let inter = sa.intersection(&sb).count() as f64;
    let union = sa.union(&sb).count() as f64;
    if union == 0.0 {
        0.0
    } else {
        inter / union
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokenizes_cjk_and_code_identifiers() {
        let toks = tokenize("DSH桌面端 Cordis configEditor 触发 React#185 崩溃");
        assert!(toks.iter().any(|t| t == "桌面"));
        assert!(toks.iter().any(|t| t == "cordis"));
        assert!(toks.iter().any(|t| t == "config"));
        assert!(toks.iter().any(|t| t == "editor"));
        assert!(toks.iter().any(|t| t == "react"));
        assert!(toks.iter().any(|t| t == "185"));
    }

    #[test]
    fn sanitizes_fts5_special_chars() {
        let q = build_fts5_query("error: src/recall-hook.ts \"{{mem}}\" (foo-bar)*").unwrap();
        assert!(q.contains("\"recall\""));
        assert!(q.contains("\"hook\""));
        assert!(!q.contains('*'));
    }

    #[test]
    fn local_embedding_similarity_ranks_related_higher() {
        let a = embed_local("DSH 桌面端运行时修改 configEditor 会导致 React 185 崩溃");
        let b = embed_local("avoid runtime configEditor mutation in DSH desktop React 185 crash");
        let c = embed_local("PostgreSQL vacuum tuning for analytics warehouse");
        assert!(cosine_similarity(&a, &b) > cosine_similarity(&a, &c));
    }
}
