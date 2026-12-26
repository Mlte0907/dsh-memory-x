mod daemon;
mod hook;
mod mcp;
mod paths;

use std::env;

use clap::{Parser, Subcommand, ValueEnum};
use memoryx_core::{run_code, sync_vault, Hall, MemoryStore, RecallQuery, SaveMemoryInput};
use tracing_subscriber::EnvFilter;

#[derive(Parser)]
#[command(
    name = "memoryx",
    version,
    about = "MemoryX — Local-first self-evolving AI brain hub for DSH, Claude Code, Cursor & Antigravity"
)]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Start the MemoryX HTTP daemon + web dashboard + idle consolidation loop
    Daemon {
        #[arg(long, default_value = "127.0.0.1")]
        bind: String,
        #[arg(long, env = "MEMORYX_PORT", default_value_t = paths::DEFAULT_PORT)]
        port: u16,
    },
    /// Run Code-Mode-over-MCP stdio server (exposes only 3 tools: memory_recall, memory_write, memory_code)
    Mcp {
        #[arg(long)]
        cwd: Option<String>,
        #[arg(long, env = "MEMORYX_SOURCE_HOST", default_value = "mcp")]
        host: String,
    },
    /// Print L0 + L1 one-page brief for a project wing or workspace
    Brief {
        #[arg(long)]
        wing: Option<String>,
        #[arg(long)]
        cwd: Option<String>,
    },
    /// Hybrid recall query
    Recall {
        query: String,
        #[arg(long)]
        wing: Option<String>,
        #[arg(long)]
        cwd: Option<String>,
        #[arg(long)]
        hall: Option<String>,
        #[arg(long, default_value_t = 5)]
        limit: usize,
        #[arg(long)]
        include_superseded: bool,
    },
    /// Save a curated memory card
    Save {
        #[arg(long)]
        hall: String,
        #[arg(long)]
        title: String,
        #[arg(long)]
        summary: String,
        #[arg(long)]
        body: Option<String>,
        #[arg(long)]
        wing: Option<String>,
        #[arg(long)]
        cwd: Option<String>,
        #[arg(long)]
        room: Option<String>,
        #[arg(long, value_delimiter = ',')]
        keywords: Vec<String>,
        #[arg(long)]
        cause: Option<String>,
        #[arg(long)]
        outcome: Option<String>,
        #[arg(long)]
        prevention: Option<String>,
        #[arg(long)]
        supersedes_id: Option<String>,
        #[arg(long, default_value = "cli")]
        host: String,
    },
    /// Execute a sandboxed Code Mode JS script against `mem`
    Code {
        script: String,
        #[arg(long)]
        wing: Option<String>,
        #[arg(long)]
        cwd: Option<String>,
        #[arg(long)]
        allow_write: bool,
    },
    /// Run self-evolution consolidation + Markdown Vault sync
    Evolve {
        #[arg(long)]
        wing: Option<String>,
    },
    /// Audit and optionally self-heal memory links, brief budgets, expired cards, and ghost vault files
    Lint {
        #[arg(long)]
        wing: Option<String>,
        #[arg(long)]
        fix: bool,
    },
    /// Incrementally ingest repository docs/ADRs (CAS SHA-256) into atlas & decisions
    Ingest {
        #[arg(long)]
        cwd: Option<String>,
        #[arg(long)]
        wing: Option<String>,
        #[arg(long)]
        force: bool,
    },
    /// Sync human-readable Obsidian-compatible Markdown Vault
    VaultSync,
    /// Show brain statistics & estimated token savings
    Stats,
    /// Run automatic SessionStart / Stop memory hook (Antigravity, Claude Code, Cursor)
    Hook {
        #[arg(value_enum)]
        target: hook::HookTarget,
    },
    /// Print ready-to-paste setup config for DSH, Claude Code, Cursor, or Antigravity
    Setup {
        #[arg(value_enum)]
        host: HostTarget,
    },
}

#[derive(Copy, Clone, ValueEnum)]
enum HostTarget {
    Dsh,
    ClaudeCode,
    Cursor,
    Antigravity,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .with_writer(std::io::stderr)
        .init();

    let cli = Cli::parse();

    match cli.command {
        Commands::Daemon { bind, port } => {
            daemon::run_daemon(&bind, port).await?;
        }
        Commands::Mcp { cwd, host } => {
            mcp::run_mcp_stdio(cwd, Some(host))?;
        }
        Commands::Brief { wing, cwd } => {
            let store = MemoryStore::open(paths::db_path())?;
            let (combined, brief) = store.render_wakeup_context(wing.as_deref(), cwd.as_deref())?;
            println!("{combined}\n\n[wing={} | est_tokens={}]", brief.wing_slug, brief.est_tokens);
        }
        Commands::Recall {
            query,
            wing,
            cwd,
            hall,
            limit,
            include_superseded,
        } => {
            let store = MemoryStore::open(paths::db_path())?;
            let parsed_hall = hall.as_deref().map(Hall::from_str).transpose()?;
            let hits = store.recall(&RecallQuery {
                query,
                wing_slug: wing,
                cwd,
                room_slug: None,
                hall: parsed_hall,
                limit: Some(limit),
                include_global: Some(true),
                include_superseded: Some(include_superseded),
                min_score: None,
                query_embedding: None,
            })?;
            println!("{}", serde_json::to_string_pretty(&hits)?);
        }
        Commands::Save {
            hall,
            title,
            summary,
            body,
            wing,
            cwd,
            room,
            keywords,
            cause,
            outcome,
            prevention,
            supersedes_id,
            host,
        } => {
            let store = MemoryStore::open(paths::db_path())?;
            let card = store.save_memory(SaveMemoryInput {
                wing_slug: wing,
                cwd,
                room_slug: room,
                hall: Hall::from_str(&hall)?,
                title,
                summary,
                body,
                keywords: if keywords.is_empty() { None } else { Some(keywords) },
                cause,
                outcome,
                prevention,
                drawer_id: None,
                source_host: Some(host),
                session_id: None,
                importance: None,
                confidence: None,
                supersedes_id,
                external_embedding: None,
                stale_after: None,
                sources: None,
                trust_tier: None,
            })?;
            let _ = sync_vault(&store, &paths::vault_dir());
            println!("{}", serde_json::to_string_pretty(&card)?);
        }
        Commands::Code {
            script,
            wing,
            cwd,
            allow_write,
        } => {
            let store = MemoryStore::open(paths::db_path())?;
            let resolved_wing = store.resolve_wing(wing.as_deref(), cwd.as_deref())?;
            let res = run_code(&store, &script, Some(&resolved_wing), allow_write)?;
            println!("{}", serde_json::to_string_pretty(&res)?);
        }
        Commands::Evolve { wing } => {
            let store = MemoryStore::open(paths::db_path())?;
            let rep = store.consolidate(wing.as_deref(), Some(&paths::vault_dir()))?;
            println!("{}", serde_json::to_string_pretty(&rep)?);
        }
        Commands::Lint { wing, fix } => {
            let store = MemoryStore::open(paths::db_path())?;
            let rep = store.lint(wing.as_deref(), Some(&paths::vault_dir()), fix)?;
            println!("{}", serde_json::to_string_pretty(&rep)?);
        }
        Commands::Ingest { cwd, wing, force } => {
            let store = MemoryStore::open(paths::db_path())?;
            let target = cwd
                .map(std::path::PathBuf::from)
                .unwrap_or_else(|| env::current_dir().unwrap_or_else(|_| std::path::PathBuf::from(".")));
            let rep = store.ingest_workspace(&target, wing.as_deref(), force)?;
            if rep.memories_created > 0 {
                let _ = sync_vault(&store, &paths::vault_dir());
            }
            println!("{}", serde_json::to_string_pretty(&rep)?);
        }
        Commands::VaultSync => {
            let store = MemoryStore::open(paths::db_path())?;
            let count = sync_vault(&store, &paths::vault_dir())?;
            println!("Synced {count} markdown files to {}", paths::vault_dir().display());
        }
        Commands::Stats => {
            let store = MemoryStore::open(paths::db_path())?;
            let stats = store.get_stats()?;
            println!("{}", serde_json::to_string_pretty(&stats)?);
        }
        Commands::Hook { target } => {
            hook::run_hook(target)?;
        }
        Commands::Setup { host } => {
            let exe = env::current_exe()
                .map(|p| p.display().to_string())
                .unwrap_or_else(|_| "memoryx".to_string());
            let repo_dir = env::current_dir()
                .map(|p| p.display().to_string())
                .unwrap_or_else(|_| "/path/to/dsh-memory-x".to_string());
            match host {
                HostTarget::Dsh => {
                    println!("# Install MemoryX Cordis plugin into DeepSeek Harness (desktop or web):");
                    println!("dsh plugin --profile desktop add link:{repo_dir}");
                }
                HostTarget::ClaudeCode => {
                    println!("# 1. Add MemoryX Code-Mode-over-MCP to Claude Code:");
                    println!("claude mcp add memoryx -e MEMORYX_SOURCE_HOST=claude-code -- \"{exe}\" mcp --host claude-code --cwd .");
                    let hooks_json = serde_json::json!({
                        "hooks": {
                            "SessionStart": [{ "hooks": [{ "type": "command", "command": format!("\"{exe}\" hook claude-start") }] }],
                            "Stop": [{ "hooks": [{ "type": "command", "command": format!("\"{exe}\" hook claude-stop") }] }],
                            "PreCompact": [{ "hooks": [{ "type": "command", "command": format!("\"{exe}\" hook claude-pre-compact") }] }]
                        }
                    });
                    println!("\n# 2. Auto-capture & startup injection hooks (~/.claude/settings.json):\n{}", serde_json::to_string_pretty(&hooks_json)?);
                }
                HostTarget::Cursor => {
                    let snippet = serde_json::json!({
                        "mcpServers": {
                            "memoryx": {
                                "command": exe,
                                "args": ["mcp", "--host", "cursor"],
                                "env": { "MEMORYX_SOURCE_HOST": "cursor" }
                            }
                        }
                    });
                    let hooks_json = serde_json::json!({
                        "version": 1,
                        "hooks": {
                            "stop": [{ "command": format!("\"{exe}\" hook cursor-stop") }]
                        }
                    });
                    println!("# 1. Add to ~/.cursor/mcp.json:\n{}", serde_json::to_string_pretty(&snippet)?);
                    println!("\n# 2. Add to ~/.cursor/hooks.json (auto-capture turns):\n{}", serde_json::to_string_pretty(&hooks_json)?);
                }
                HostTarget::Antigravity => {
                    let snippet = serde_json::json!({
                        "mcpServers": {
                            "memoryx": {
                                "command": exe,
                                "args": ["mcp", "--host", "antigravity"],
                                "env": { "MEMORYX_SOURCE_HOST": "antigravity" }
                            }
                        }
                    });
                    let hooks_json = serde_json::json!({
                        "memoryx-auto-brain": {
                            "enabled": true,
                            "SessionStart": [{ "type": "command", "command": format!("\"{exe}\" hook antigravity-start"), "timeout": 5 }],
                            "Stop": [{ "type": "command", "command": format!("\"{exe}\" hook antigravity-stop"), "timeout": 10 }]
                        }
                    });
                    println!("# 1. Add to ~/.gemini/config/mcp_config.json:\n{}", serde_json::to_string_pretty(&snippet)?);
                    println!("\n# 2. Add to ~/.gemini/config/hooks.json (auto-inject L1 + auto-capture turns):\n{}", serde_json::to_string_pretty(&hooks_json)?);
                }
            }
        }
    }

    Ok(())
}
