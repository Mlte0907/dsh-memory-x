# MemoryX (`dsh-memory-x`) 架构设计

> **定位**：面向 DeepSeek Harness（DSH）生态的第一公民「类人记忆大脑中枢」，同时通过 **Code-Mode-over-MCP（仅 3 个工具）** 面向 Claude Code、Cursor、Antigravity、Codex 等所有编码代理开放同一份本地记忆大脑。

---

## 1. 核心目标：解决四大痛点

1. **防失忆（Anti-Amnesia）**：不仅跨会话持久化，而且专治 DSH 长会话触发 `compaction` 后的“瞬间失忆”。
2. **省 Token（Token Efficiency）**：通过 **L0 → L1 → L2 → L3 渐进式披露** 与 **KV-Cache 字节级稳定协议**，让切换任意 AI 工具（Claude Code / Cursor / Antigravity / DSH）无需从头 glob/grep 调研代码库，单次会话即可节省数万 Token。
3. **自进化大脑（Self-Evolving Brain）**：自动从工程实战中提炼「踩坑库（Pitfalls）」「优秀案例（Golden Cases）」「因果决策链（Decisions）」，在空闲期自动去重归并、双时态淘汰过期结论、把跨项目高频踩坑晋升到全局大脑并建立关联隧道（Tunnels）。
4. **本地零依赖隐私（Local-First & Zero-Python）**：单 Rust 二进制 `memoryx` + SQLite WAL，无需 Python/ChromaDB，无需外部 API Key 即可开箱使用（中文 `jieba-rs` 分词 + 代码标识符切分 + 本地确定性向量 + RRF 混合检索）。

---

## 2. Palace + Brain 数据模型

借鉴 MemPalace 的空间寻址骨架，升级为面向软件工程与个人知识演化的类人记忆宫殿：

- **Wing（翼 / 作用域）**：
  - `global`：跨项目通用原则、个人编码偏好、通用避坑法则。
  - `<project-slug>`：按 Git Remote / 仓库目录自动绑定的项目翼，彼此隔离不串台。
- **Room（室 / 模块或分支）**：如 `auth`、`cordis-hooks`、`build`、`general`。
- **Hall（6 大认知展厅）**：
  1. `atlas`：项目全景地图与核心入口文件索引。
  2. `decisions`：架构选型与因果决策链（`cause → decision → outcome`）。
  3. `pitfalls`：踩坑档案（`现象/cause → 根因 → 正确解法/outcome → 禁忌/prevention`）。
  4. `golden_cases`：实测高分优秀案例与可复用架构模式。
  5. `profile`：用户工作流偏好、代码风格洁癖、硬性红线。
  6. `episodes`：L3 原始对话与检查点抽屉。
- **Drawer（L3 原文抽屉）**：不可变原文账本（SHA-256 去重），保证重要堆栈、命令与原始上下文永不失真。
- **Tunnels（跨 Wing 隧道）**：连接跨项目的相似踩坑、可复用案例或新旧决策替代关系（`supersedes` / `similar_pitfall` / `reusable_pattern`）。

---

## 3. L0 → L3 渐进式披露与省 Token 协议

| 层级 | Token 预算 | 注入时机 | 内容 |
|---|---|---|---|
| **L0 Identity** | ~120-180 tokens | 首轮注入（**恒定不变，100% 命中 KV-Cache**） | 用户偏好摘要、MemoryX 使用纪律、活跃 Wing 索引 |
| **L1 Project Brief** | ~350-500 tokens | 进入项目 / 新会话 / 压缩重注入 | 项目 Atlas 速览、Top 5 核心决策、Top 5 高危踩坑、Top 5 优秀案例、跨项目提示、Rooms 目录 |
| **L2 Memory Cards** | 按需 0-3 条（~100 tokens/条） | 主动调用 `memory_recall` / `memory_code` | 带证据 ID、双时态状态、因果链、置信度得分的结构化卡片 |
| **L3 Verbatim Drawers** | **常驻 0 tokens** | 仅在核对精确堆栈/原文时按 ID 拉取 | 原始对话片段、Diff 摘要、完整报错 |

### KV-Cache 零破坏策略（DSH）
- `systemPrompt.section` 中的指令模板始终恒定；动态内容全部通过 `systemPrompt.variable('memoryx_brief', ...)` 注入，同时彻底规避 DSH 严格 `{{name}}` 模板插值崩溃风险。
- 不在每轮盲目往 System Prompt 塞随机召回结果，保证 API 前缀缓存高命中率。

---

## 4. 抗压缩失忆生命周期（DSH Cordis）

1. **会话就绪（`agent/created` / `agent/session-start`）**：绑定项目 Wing，在 `system-prompt/assemble` 首轮有界等待（默认 800ms）后注入 L0+L1 简报。
2. **回合捕获（`session/event` + `agent/turn-stopping`）**：无阻塞将用户/助手核心交互写入 L3 Drawer，并运行本地启发式高信号提炼（识别踩坑、决策、偏好、优秀案例）。
3. **压缩前抢救（`compaction/start` / `compaction/summary`）**：立即把当前未落盘对话与摘要刷盘为检查点 Drawer。
4. **压缩后重注入（`compaction/end` 无 error）**：自动用「L1 项目简报 + 本会话新产生/命中记忆快照」刷新 `memoryx_brief`，下一轮模型立刻找回上下文，无需重新读文件。

---

## 5. 混合检索引擎 & 类人遗忘进化

### 检索打分管线
1. **FTS5 BM25**：`jieba-rs` 中文分词 + `camelCase`/`snake_case`/路径/错误码切分，Query 严格清洗转义，杜绝 FTS5 语法错误。
2. **本地确定性语义向量**：256 维归一化字符 n-gram + 词袋特征向量（零模型下载，也预留外接高维向量字段）。
3. **RRF 融合 + 作用域/展厅加权 + 艾宾浩斯强化衰减**：
   $$\text{effective\_half\_life} = \text{base\_half\_life} \times (1 + 0.35 \ln(1 + \text{recall\_count})) \times \text{strength}$$
   每次有效召回都会强化记忆生命力；过时决策标为 `superseded` 后默认退出常规召回，但保留可溯源档案。

### 后台自进化（Sleep / Dream Consolidation）
- **去重合并**：同 Wing 同 Hall 下余弦+词法相似度 $\ge 0.78$ 的近似卡片自动合并强化。
- **双时态冲突淘汰**：检测新决策覆盖旧方案时建立 `supersedes` 隧道并归档旧卡。
- **跨项目晋升**：在 $\ge 2$ 个项目出现的同类踩坑/优秀案例自动抽象晋升至 `global` 翼并建隧道。
- **简报刷新 + Markdown Vault 镜像**：自动更新 `project_briefs` 并导出人类可直接阅读编辑的 Markdown 文件库。

---

## 6. Code-Mode-over-MCP 与多宿主拓扑

只暴露 **3 个核心工具**（Schema 总计约 650 tokens）：
1. `memory_recall` — 混合检索回忆（单跳快速查询）。
2. `memory_write` — 写入或更新记忆卡片（支持 `supersedes_id` 双时态取代）。
3. `memory_code` — 在 Rust 内嵌 **Boa 纯 Rust JS 沙箱**（严格循环/递归限制，零文件系统与网络权限）中执行多跳过滤/聚合脚本，只返回精炼 JSON 结果。

同一份 `memoryx` 二进制：
- 对 **DSH**：由 `dsh-memory-x` Cordis 插件自动托管后台 `memoryx daemon`（Loopback HTTP + 本地仪表盘 `http://127.0.0.1:37890`）。
- 对 **Claude Code / Cursor / Antigravity**：直接通过 `memoryx mcp` 以标准 `stdio` MCP 接入（自动优先复用 daemon，daemon 未起时直连本地 SQLite WAL）。
