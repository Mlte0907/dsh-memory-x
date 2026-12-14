use std::env;
use std::path::PathBuf;

pub const DEFAULT_PORT: u16 = 37890;

pub fn memoryx_home() -> PathBuf {
    if let Ok(val) = env::var("MEMORYX_HOME") {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join(".memoryx")
}

pub fn db_path() -> PathBuf {
    memoryx_home().join("memoryx.sqlite3")
}

pub fn vault_dir() -> PathBuf {
    memoryx_home().join("vault")
}

pub fn daemon_info_path() -> PathBuf {
    memoryx_home().join("daemon.json")
}
