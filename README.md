# MemoryX (`dsh-memory-x`)

> **专为 DeepSeek Harness (DSH) 打造的自进化类人记忆大脑中枢** —— 兼顾极速省 Token、抗压缩失忆，并通过 **Code-Mode-over-MCP（仅 3 工具）** 让 Claude Code、Cursor、Antigravity 共享同一个本地大脑。

---

## 直接安装到 DeepSeek Harness (DSH)

### 方式一：从 GitHub 直接安装（推荐，测试版 `v0.1.0-beta.11`）

```bash
# 桌面端 (desktop profile)
dsh plugin --profile desktop add github:Mlte0907/dsh-memory-x

# Web 端 (web profile)
dsh plugin --profile web add github:Mlte0907/dsh-memory-x
```

安装并重启 DSH 后，插件首次加载会自动从 [GitHub Releases](https://github.com/Mlte0907/dsh-memory-x/releases) 下载对应平台的 `memoryx` Rust 单二进制至 `~/.memoryx/bin/` 并拉起本地大脑守护进程（零 Python、零 ChromaDB、无需外部 API Key）。

> 若网络环境不方便自动下载，也可从 Release 页面手动下载 `memoryx-linux-x64`（或其他平台包）放到 `~/.memoryx/bin/` 并 `chmod +x`。

### 支持的平台

插件会自动下载当前平台对应的预编译二进制。请确认 Release 中存在以下资产：

| 平台 | 架构 | Release 资产 |
|---|---|---|
| macOS | Apple Silicon（arm64） | `memoryx-darwin-arm64` |
| macOS | Intel（x64） | `memoryx-darwin-x64` |
| Linux | x64（glibc） | `memoryx-linux-x64` |
| Windows | x64 | `memoryx-win32-x64.exe` |

其他平台/架构（例如 Linux arm64、Windows arm64）目前没有预编译包；如果 Release 缺少对应资产，插件会下载失败并显示 `MemoryX daemon is not running yet`。Linux 包面向 glibc 系统，Alpine 等 musl 系统暂不适用。

### 方式二：本地源码直连开发

```bash
cargo build --release
npm install --no-bin-links --legacy-peer-deps
npm run build
dsh plugin --profile desktop add link:/run/media/xiaoxin/Data/dsh/dsh-memory-x
```

---

## 核心特性

- **零 Python / 零外部 API Key 开箱即用**：单 Rust 二进制（内嵌 SQLite WAL + FTS5 + `jieba-rs` 中文分词 + 混合 RRF 检索 + Boa 纯 Rust JS 沙箱）。
- **MemPalace 宫殿升级版结构**：`Wing(项目/global) → Room(模块/分支) → Hall(atlas/decisions/pitfalls/golden_cases/profile/episodes) → Drawer(不可变原文)` + 跨项目 `Tunnels`。
- **L0 → L3 渐进式披露省 Token**：新会话或切换其他 AI 工具时自动挂载 ~400 tokens 的 L1 项目一页纸简报（含架构速览、高危踩坑、优秀案例、最近决策），告别重复 `glob/grep` 冷启动调研。
- **专治 DSH 压缩失忆 + 双轨上下文投放**：
  - **自动注入轨**：新会话自动挂载 ~400 tokens L1 项目一页纸简报 + 每轮用户消息高置信（score >= 3.0）相关经验自动召回 + 压缩结束（`compaction/end`）自动重注入工作快照，System Prompt 模板字节恒定不破坏 KV-Cache。
  - **Agent 按需深查轨**：Agent 可随时调用 `memory_recall` / `memory_code`（Boa JS 沙箱多跳/L3 原文深查）与 `memory_write`（结构化写入）。
- **100% 全自动后台自进化与归档**：零人工操作，实时自动提炼自然语言踩坑/决策/最佳实践，空闲 60s 或每 5 轮自动触发去重合并、双时态淘汰、跨项目晋升、异常/低价值陈旧噪音自动归档与 Vault 同步。
- **Obsidian 式双向链接 + 原子笔记 + 交互式星系图谱（Galaxy Graph）**：
  - 支持 `[[wikilinks]]` 语法与语义关键词/相同 Room 自动星图关联，生成带 YAML Frontmatter、出链与反向链接（Backlinks）的原子 Markdown 笔记（`~/.memoryx/vault/<wing>/notes/<id>.md`）。
  - DSH 控制台新增「**星系图谱**」与「**笔记与宫殿**」视图，支持自由拖拽平移缩放、按展厅/Agent 平台着色与筛选、悬停邻域高亮与点击节点直达双向链接。
- **全链路 Agent 平台来源标注（`source_host`）**：所有记忆与 L3 抽屉统一标注来源平台（`DSH`、`Antigravity`、`Claude Code`、`Cursor`、`Codex`），在 L1 简报、自动召回、`memory_recall`/`memory_code` 与图谱卡片中清晰标识，方便多宿主协作无缝识别上下文出处。
- **原生内嵌 DSH 控制台（零额外端口）**：直接嵌入 DSH **左侧边栏（MemoryX）** 与 **会话顶部标签栏（记忆中枢）**，走 DSH 同源连接代理，桌面端、Web 端与手机远程访问开箱即用。

---

## 接入 Antigravity / Claude Code / Cursor（共享同一大脑 + 全自动读写）

使用 `~/.memoryx/bin/memoryx-linux-x64`（或本地编译的 `./target/release/memoryx`）即可一键查看各宿主的 **MCP 工具接入** 与 **生命周期自动写入 Hook（`memoryx hook`）** 配置（开局自动注入 L1 简报 + 每轮结束自动捕获蒸馏并标出来源平台）：

```bash
memoryx setup antigravity
memoryx setup claude-code
memoryx setup cursor
memoryx setup dsh
```

---

## CLI 常用命令

```bash
# 查看当前项目 L1 简报（极省 Token 冷启动摘要）
memoryx brief --cwd .

# 写入一条踩坑或优秀案例
memoryx save --hall pitfalls --title "避免运行时改写 Cordis configEditor" \
  --summary "在 DSH 桌面端运行时通过 configEditor 修改网络配置会触发重启崩溃" \
  --cause "Electron 渲染器订阅重载触发 React #185" \
  --prevention "静态写入 patch 文件，不在运行时修改" \
  --keywords cordis,configEditor,react185

# 混合检索
memoryx recall "Cordis 崩溃" --limit 5

# Code Mode 沙箱多跳查询（零中间上下文污染）
memoryx code 'return mem.search("Cordis", { limit: 10 }).filter(x => x.hall === "pitfalls")'

# 触发一次自进化整理与 Markdown Vault 同步
memoryx evolve

# 查看记忆库与省 Token 统计
memoryx stats
```

---

## 数据目录

默认存储于 `~/.memoryx`（可通过环境变量 `MEMORYX_HOME` 覆盖）：
- `~/.memoryx/bin/`：自动下载或放置的 `memoryx` 二进制
- `~/.memoryx/memoryx.sqlite3`：SQLite WAL 宫殿数据库
- `~/.memoryx/vault/`：自动同步的 Markdown 知识库（可用 Obsidian 打开或 Git 同步）
- `~/.memoryx/daemon.json`：运行中的守护进程端口与状态描述

详细架构见 [ARCHITECTURE.md](file:///run/media/xiaoxin/Data/dsh/dsh-memory-x/ARCHITECTURE.md)。
