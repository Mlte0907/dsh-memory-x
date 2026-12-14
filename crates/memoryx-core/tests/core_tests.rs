use tempfile::tempdir;

use memoryx_core::{
    run_code, sync_vault, CaptureTurnInput, Hall, MemoryStatus, MemoryStore, RecallQuery,
    SaveMemoryInput,
};

#[test]
fn palace_crud_hybrid_recall_and_superseded_filtering() {
    let store = MemoryStore::open_in_memory().unwrap();

    let drawer = store
        .append_drawer(
            "dsh-remote-x",
            Some("desktop"),
            Some("sess-1"),
            "dsh",
            "assistant",
            "Runtime configEditor mutation caused React #185 crash in Electron renderer.",
        )
        .unwrap();

    // Duplicate content hashes to same drawer
    let drawer_dup = store
        .append_drawer(
            "dsh-remote-x",
            Some("desktop"),
            Some("sess-1"),
            "dsh",
            "assistant",
            "Runtime configEditor mutation caused React #185 crash in Electron renderer.",
        )
        .unwrap();
    assert_eq!(drawer.id, drawer_dup.id);

    let old_dec = store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("dsh-remote-x".into()),
            cwd: None,
            room_slug: Some("desktop".into()),
            hall: Hall::Decisions,
            title: "Use runtime configEditor for LAN port".into(),
            summary: "Mutate configEditor at runtime to expose port 38780".into(),
            body: None,
            keywords: Some(vec!["configEditor".into(), "port".into()]),
            cause: None,
            outcome: None,
            prevention: None,
            drawer_id: Some(drawer.id.clone()),
            source_host: Some("dsh".into()),
            session_id: Some("sess-1".into()),
            importance: Some(0.8),
            confidence: Some(0.8),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    let new_dec = store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("dsh-remote-x".into()),
            cwd: None,
            room_slug: Some("desktop".into()),
            hall: Hall::Decisions,
            title: "改用静态 patch 写入 LAN port 暴露配置".into(),
            summary: "放弃运行时 configEditor，改为静态写入 patch 文件暴露 38780 端口，彻底避免 React #185".into(),
            body: None,
            keywords: Some(vec!["configEditor".into(), "patch".into(), "React".into()]),
            cause: Some("运行时修改 configEditor 会触发桌面端渲染器重载崩溃".into()),
            outcome: Some("桌面端零崩溃".into()),
            prevention: Some("禁止运行时调用 configEditor".into()),
            drawer_id: Some(drawer.id.clone()),
            source_host: Some("dsh".into()),
            session_id: Some("sess-1".into()),
            importance: Some(0.95),
            confidence: Some(0.95),
            supersedes_id: Some(old_dec.id.clone()),
            external_embedding: None,
        })
        .unwrap();

    let old_loaded = store.get_memory(&old_dec.id).unwrap().unwrap();
    assert_eq!(old_loaded.status, MemoryStatus::Superseded);
    assert_eq!(old_loaded.superseded_by.as_deref(), Some(new_dec.id.as_str()));

    let hits = store
        .recall(&RecallQuery {
            query: "configEditor 崩溃 端口".into(),
            wing_slug: Some("dsh-remote-x".into()),
            limit: Some(5),
            ..Default::default()
        })
        .unwrap();
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].memory.id, new_dec.id);

    // L1 brief & post-compaction recovery snapshot
    let (wakeup, brief) = store.render_wakeup_context(Some("dsh-remote-x"), None).unwrap();
    assert!(wakeup.contains("L1 Project Brief"));
    assert!(wakeup.contains(&new_dec.title));
    assert!(brief.est_tokens > 10);

    let snap = store
        .render_post_compact_snapshot(Some("dsh-remote-x"), None, "sess-1")
        .unwrap();
    assert!(snap.contains("Session Working Memory"));
    assert!(snap.contains(&drawer.id));
}

#[test]
fn self_evolution_merges_promotes_and_syncs_vault() {
    let store = MemoryStore::open_in_memory().unwrap();

    // Two near-duplicate pitfalls in project-a
    store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("project-a".into()),
            cwd: None,
            room_slug: Some("sqlite".into()),
            hall: Hall::Pitfalls,
            title: "SQLite multi-client write lock drops writes".into(),
            summary: "Multiple MCP clients opening SQLite directly cause busy lock dropped writes; use single daemon writer".into(),
            body: None,
            keywords: Some(vec!["sqlite".into(), "lock".into()]),
            cause: None,
            outcome: None,
            prevention: Some("Use single-writer daemon with WAL".into()),
            drawer_id: None,
            source_host: Some("dsh".into()),
            session_id: None,
            importance: Some(0.9),
            confidence: Some(0.9),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("project-a".into()),
            cwd: None,
            room_slug: Some("sqlite".into()),
            hall: Hall::Pitfalls,
            title: "SQLite multi-client write lock drops writes".into(),
            summary: "Multiple MCP clients opening SQLite directly cause busy lock dropped writes; use single daemon writer".into(),
            body: None,
            keywords: Some(vec!["wal".into()]),
            cause: None,
            outcome: None,
            prevention: None,
            drawer_id: None,
            source_host: Some("claude-code".into()),
            session_id: None,
            importance: Some(0.7),
            confidence: Some(0.8),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    // Matching pitfall in project-b -> should promote to global & link tunnel
    store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("project-b".into()),
            cwd: None,
            room_slug: Some("storage".into()),
            hall: Hall::Pitfalls,
            title: "SQLite multi-client write lock drops writes".into(),
            summary: "Multiple MCP clients opening SQLite directly cause busy lock dropped writes; route writes through daemon".into(),
            body: None,
            keywords: Some(vec!["sqlite".into(), "daemon".into()]),
            cause: None,
            outcome: None,
            prevention: Some("Single writer daemon + WAL".into()),
            drawer_id: None,
            source_host: Some("cursor".into()),
            session_id: None,
            importance: Some(0.85),
            confidence: Some(0.85),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    // Also seed a legacy noisy question card so consolidate() proves autonomous noise archiving.
    let noisy_card = store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("project-a".into()),
            cwd: None,
            room_slug: Some("hooks".into()),
            hall: Hall::Pitfalls,
            title: "Also check the pcbeta thread content?".into(),
            summary: "Also check the pcbeta thread content? It's a forum requiring login maybe. Skip; cite as evidence of a known workaround.".into(),
            body: None,
            keywords: None,
            cause: None,
            outcome: None,
            prevention: None,
            drawer_id: None,
            source_host: Some("dsh".into()),
            session_id: None,
            importance: Some(0.85),
            confidence: Some(0.75),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    let dir = tempdir().unwrap();
    let vault_dir = dir.path().join("vault");
    let report = store.consolidate(None, Some(&vault_dir)).unwrap();
    assert!(report.auto_archived >= 1);
    assert_eq!(
        store.get_memory(&noisy_card.id).unwrap().unwrap().status,
        MemoryStatus::Archived
    );
    assert!(report.merged_duplicates >= 1);
    assert!(report.promoted_global >= 1);
    assert!(report.created_tunnels >= 2);
    assert!(vault_dir.join("INDEX.md").exists());
    assert!(vault_dir.join("global").join("pitfalls.md").exists());

    // Heuristic capture_turn test: auto-distills natural-language pitfalls without explicit prefixes while ignoring reasoning noise
    let cap = store
        .capture_turn(&CaptureTurnInput {
            wing_slug: Some("project-a".into()),
            cwd: None,
            room_slug: Some("hooks".into()),
            session_id: "s-cap".into(),
            source_host: Some("dsh".into()),
            user_text: Some("以后都默认不要往 ~/.dsh/profiles 里乱写测试数据".into()),
            assistant_text: Some(
                "Also check the pcbeta thread content? It's a forum requiring login maybe. Skip; cite as evidence of a known workaround.\n报错 404 的原因是旧进程占用了端口，改为启动时自动校验版本并替换旧守护进程。"
                    .into(),
            ),
            distill: Some(true),
        })
        .unwrap();
    assert_eq!(cap.drawer_ids.len(), 2);
    assert_eq!(cap.distilled_memory_ids.len(), 2);
    for mid in &cap.distilled_memory_ids {
        let card = store.get_memory(mid).unwrap().unwrap();
        assert!(!card.title.contains("pcbeta"));
    }

    // Analytics & delete_memory test
    let analytics = store.get_analytics().unwrap();
    assert_eq!(analytics.daily_7d.len(), 7);
    assert_eq!(analytics.heatmap_42d.len(), 42);
    assert_eq!(analytics.hall_breakdown.len(), 6);
    assert!(analytics.stats.active_memories_count >= 2);

    let first_id = cap.distilled_memory_ids[0].clone();
    assert!(store.delete_memory(&first_id).unwrap());
    assert!(store.get_memory(&first_id).unwrap().is_none());

    let files = sync_vault(&store, &vault_dir).unwrap();
    assert!(files >= 3);
}

#[test]
fn code_mode_sandbox_executes_queries_and_blocks_infinite_loops() {
    let store = MemoryStore::open_in_memory().unwrap();
    let d = store
        .append_drawer("demo", Some("api"), None, "dsh", "assistant", "Exact raw stack trace line 42")
        .unwrap();
    store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("demo".into()),
            cwd: None,
            room_slug: Some("api".into()),
            hall: Hall::GoldenCases,
            title: "Code-Mode-over-MCP 3 tools pattern".into(),
            summary: "Expose recall, write, code instead of 40 flat tools to save 95% schema tokens".into(),
            body: None,
            keywords: Some(vec!["mcp".into(), "code-mode".into()]),
            cause: None,
            outcome: None,
            prevention: None,
            drawer_id: Some(d.id.clone()),
            source_host: Some("dsh".into()),
            session_id: None,
            importance: Some(0.95),
            confidence: Some(0.95),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    let res = run_code(
        &store,
        r#"
        const hits = mem.search("Code-Mode", { wing: "demo", limit: 5 });
        return hits.map(h => ({
          title: h.title,
          raw: h.drawer_id ? mem.drawer(h.drawer_id, 20).content : null
        }));
        "#,
        Some("demo"),
        false,
    )
    .unwrap();
    assert!(res.ok, "unexpected sandbox failure: {:?}", res.value);
    assert_eq!(res.value[0]["raw"], "Exact raw stack trac");

    // Write blocked in read-only mode
    let ro = run_code(
        &store,
        r#"return mem.save({ hall: "atlas", title: "x", summary: "y" });"#,
        Some("demo"),
        false,
    )
    .unwrap();
    assert!(!ro.ok);

    // Infinite loop must fail cleanly under loop limit
    let inf = run_code(&store, "while (true) {}", Some("demo"), false).unwrap();
    assert!(!inf.ok);
}

#[test]
fn obsidian_links_galaxy_graph_atomic_notes_and_platform_attribution() {
    let store = MemoryStore::open_in_memory().unwrap();
    assert_eq!(memoryx_core::normalize_source_host("agy"), "antigravity");
    assert_eq!(memoryx_core::normalize_source_host("dsh-ui"), "dsh");

    let first = store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("galaxy-app".into()),
            cwd: None,
            room_slug: Some("graph".into()),
            hall: Hall::Decisions,
            title: "Use SVG Force Galaxy Graph".into(),
            summary: "Render MemoryX Galaxy Graph cleanly inside DSH webview without WebGL dependencies.".into(),
            body: None,
            keywords: Some(vec!["obsidian".into(), "galaxy".into(), "graph".into()]),
            cause: None,
            outcome: None,
            prevention: None,
            drawer_id: None,
            source_host: Some("dsh".into()),
            session_id: None,
            importance: Some(0.9),
            confidence: Some(0.9),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();

    let second = store
        .save_memory(SaveMemoryInput {
            wing_slug: Some("galaxy-app".into()),
            cwd: None,
            room_slug: Some("mcp".into()),
            hall: Hall::GoldenCases,
            title: "Antigravity MCP Brain Sync".into(),
            summary: format!("Connect Antigravity via stdio MCP and link with [[{}|Galaxy Graph]].", first.id),
            body: Some(format!("Builds cross-platform memory alongside [[Use SVG Force Galaxy Graph]].")),
            keywords: Some(vec!["obsidian".into(), "antigravity".into(), "graph".into()]),
            cause: None,
            outcome: None,
            prevention: None,
            drawer_id: None,
            source_host: Some("antigravity".into()),
            session_id: None,
            importance: Some(0.88),
            confidence: Some(0.9),
            supersedes_id: None,
            external_embedding: None,
        })
        .unwrap();
    assert_eq!(second.source_host, "antigravity");

    // Wikilinks created a bidirectional tunnel visible on both note details and the graph
    let detail_first = store.get_note_detail(&first.id).unwrap().unwrap();
    assert_eq!(detail_first.backlinks.len(), 1);
    assert_eq!(detail_first.backlinks[0].id, second.id);
    assert_eq!(detail_first.backlinks[0].source_host, "antigravity");
    assert!(detail_first.markdown.contains("source_host: dsh"));
    assert!(detail_first.markdown.contains("## Backlinks"));

    let detail_second = store.get_note_detail(&second.id).unwrap().unwrap();
    assert_eq!(detail_second.outgoing_links.len(), 1);
    assert_eq!(detail_second.outgoing_links[0].id, first.id);

    let graph = store.get_graph(Some("galaxy-app"), None, false, 100).unwrap();
    assert_eq!(graph.nodes.len(), 2);
    assert!(!graph.edges.is_empty());
    assert!(graph.platforms.contains(&"antigravity".to_string()));
    assert!(graph.platforms.contains(&"dsh".to_string()));

    let brief = store.get_or_build_l1_brief(Some("galaxy-app"), None, false).unwrap();
    assert!(brief.brief_markdown.contains("via antigravity"));
    assert!(brief.brief_markdown.contains("via dsh"));

    let analytics = store.get_analytics().unwrap();
    assert!(analytics
        .platform_breakdown
        .iter()
        .any(|p| p.host == "antigravity" && p.memories_count == 1));
    assert!(analytics
        .platform_breakdown
        .iter()
        .any(|p| p.host == "dsh" && p.memories_count == 1));

    let dir = tempdir().unwrap();
    let vault_dir = dir.path().join("vault");
    let count = sync_vault(&store, &vault_dir).unwrap();
    assert!(count >= 4);
    assert!(vault_dir
        .join("galaxy-app")
        .join("notes")
        .join(format!("{}.md", first.id))
        .exists());
    let note_disk = std::fs::read_to_string(
        vault_dir
            .join("galaxy-app")
            .join("notes")
            .join(format!("{}.md", second.id)),
    )
    .unwrap();
    assert!(note_disk.contains("## Outgoing Links"));
    assert!(note_disk.contains(&format!("[[galaxy-app/notes/{}|Use SVG Force Galaxy Graph]]", first.id)));

    // Substantive config/analysis turn without explicit tags distills automatically into Hall::Atlas
    let turn_cap = store
        .capture_turn(&CaptureTurnInput {
            wing_slug: Some("galaxy-app".into()),
            cwd: None,
            room_slug: Some("env".into()),
            session_id: "s-atlas-turn".into(),
            source_host: Some("dsh".into()),
            user_text: Some("获取本机配置，然后对比本机系统和 macOS 15".into()),
            assistant_text: Some(
                "## 一、本机配置（实测）\n\n一句话：华硕 S550CM（2012 年款）笔记本，搭载 Intel Core i5-3317U，运行 Ubuntu 26.10。\n\n| 项目 | 实测值 |\n|---|---|\n| 机型 | S550CM |\n结论：该机型无官方支持的 macOS 15 驱动路径。"
                    .into(),
            ),
            distill: Some(true),
        })
        .unwrap();
    assert!(!turn_cap.distilled_memory_ids.is_empty());
    let atlas_card = store
        .get_memory(&turn_cap.distilled_memory_ids[0])
        .unwrap()
        .unwrap();
    assert_eq!(atlas_card.hall, Hall::Atlas);
    assert!(atlas_card.summary.contains("S550CM"));
}
