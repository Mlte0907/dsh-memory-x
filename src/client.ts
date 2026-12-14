// @ts-ignore — provided externally by DSH __ModuleLoader__ runtime
import React from 'react'

export const NS = 'memoryX'
export const PANEL_ID = 'memoryx'
export const inject = ['slots', 'locale', 'sessions'] as const

const BASE = '/api/memoryx'

const h = React.createElement
const useState = React.useState
const useEffect = React.useEffect
const useCallback = React.useCallback

interface ClientCtx {
  slots: {
    inject(slotName: string, fn: () => unknown): () => void
    register(meta: Record<string, unknown>, component: unknown): () => void
  }
  locale: {
    register(ns: string, dict: Record<string, Record<string, string>>): () => void
    bind(ns: string): (key: string) => string
  }
  get?<T = unknown>(name: string): T | undefined
  effect(fn: () => (() => void) | void, label?: string): () => void
}

interface SessionsStoreLike {
  list?: {
    getSnapshot?: () => {
      byId?: Record<string, { cwd?: string; running?: boolean; updatedAt?: number }>
    }
  }
}

const zh = {
  panel: 'MemoryX',
  tab: '记忆中枢',
  title: 'MemoryX 记忆中枢',
  refresh: '刷新',
  evolve: '自进化整理',
  evolving: '整理中...',
  wingLabel: '项目宫殿 (Wing)',
  subBrief: 'L1 简报',
  subPalace: '记忆宫殿',
  subSearch: '检索 / Code Mode',
  subWrite: '写入记忆',
  allHalls: '全部展厅',
  searchBtn: '混合检索',
  codeBtn: '运行 Code Mode',
  saveBtn: '写入记忆宫殿',
  saving: '写入中...',
  copyBrief: '复制简报',
  copied: '已复制',
}

const en = {
  panel: 'MemoryX',
  tab: 'MemoryX',
  title: 'MemoryX Brain Console',
  refresh: 'Refresh',
  evolve: 'Evolve & Sync',
  evolving: 'Evolving...',
  wingLabel: 'Wing',
  subBrief: 'L1 Brief',
  subPalace: 'Palace',
  subSearch: 'Recall / Code Mode',
  subWrite: 'Write',
  allHalls: 'All Halls',
  searchBtn: 'Hybrid Recall',
  codeBtn: 'Run Code Mode',
  saveBtn: 'Save Memory',
  saving: 'Saving...',
  copyBrief: 'Copy Brief',
  copied: 'Copied',
}

const PANEL_CSS = `
.mx-root {
  height: 100%;
  overflow-y: auto;
  padding: 16px 20px;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-size: 13px;
  line-height: 1.5;
  box-sizing: border-box;
}
.mx-root * { box-sizing: border-box; }
.mx-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.22));
}
.mx-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.mx-title { margin: 0; font-size: 16px; font-weight: 600; }
.mx-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(59,130,246,0.12);
  color: var(--dsw-alias-state-info-primary, #2563eb);
  border: 1px solid rgba(59,130,246,0.28);
}
.mx-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.mx-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 8px;
  margin: 12px 0;
}
.mx-stat-card {
  background: rgba(127,127,127,0.06);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
  border-radius: 10px;
  padding: 10px 12px;
}
.mx-stat-label { font-size: 11px; color: var(--dsw-alias-label-secondary, #656d76); }
.mx-stat-val { font-size: 18px; font-weight: 700; margin-top: 2px; }
.mx-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.mx-tab {
  background: transparent;
  color: var(--dsw-alias-label-secondary, #656d76);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.24));
  border-radius: 8px;
  padding: 5px 12px;
  font-size: 12px;
  cursor: pointer;
}
.mx-tab.active {
  background: var(--dsw-alias-label-primary, #1f2328);
  color: var(--dsw-alias-bg-base, #ffffff);
  border-color: transparent;
}
.mx-btn {
  background: var(--dsw-alias-label-primary, #1f2328);
  color: var(--dsw-alias-bg-base, #ffffff);
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.mx-btn.secondary {
  background: rgba(127,127,127,0.1);
  color: var(--dsw-alias-label-primary, #1f2328);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.24));
}
.mx-btn:disabled { opacity: 0.55; cursor: default; }
.mx-input, .mx-select, .mx-textarea {
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.3));
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  font-family: inherit;
}
.mx-textarea { width: 100%; font-family: ui-monospace, SFMono-Regular, monospace; }
.mx-pre {
  background: rgba(127,127,127,0.06);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
  border-radius: 10px;
  padding: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 12px;
  margin: 0;
  max-height: 460px;
  overflow: auto;
}
.mx-card {
  background: rgba(127,127,127,0.04);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 10px;
}
.mx-hall {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
}
.mx-hall-pitfalls { background: rgba(239,68,68,0.14); color: #dc2626; }
.mx-hall-golden_cases { background: rgba(16,185,129,0.14); color: #059669; }
.mx-hall-decisions { background: rgba(59,130,246,0.14); color: #2563eb; }
.mx-hall-atlas { background: rgba(245,158,11,0.14); color: #d97706; }
.mx-hall-profile { background: rgba(139,92,246,0.14); color: #7c3aed; }
.mx-hall-episodes { background: rgba(107,114,128,0.14); color: #4b5563; }
.mx-muted { color: var(--dsw-alias-label-secondary, #656d76); font-size: 12px; }
.mx-err {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(239,68,68,0.1);
  border: 1px solid rgba(239,68,68,0.3);
  color: #dc2626;
  margin-bottom: 10px;
  font-size: 12px;
}
.mx-form { display: grid; gap: 8px; max-width: 720px; }
`

function resolveCurrentCwd(ctx: ClientCtx): string | undefined {
  const byId = ctx.get?.<SessionsStoreLike>('sessions')?.list?.getSnapshot?.()?.byId
  if (!byId) return undefined
  const rows = Object.values(byId).filter((s) => typeof s.cwd === 'string' && s.cwd.length > 0)
  if (rows.length === 0) return undefined
  const running = rows.filter((s) => s.running === true)
  const pool = running.length > 0 ? running : rows
  pool.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  return pool[0]?.cwd
}

function injectStyles(): () => void {
  if (typeof document === 'undefined') return () => {}
  const tagId = 'dsh-memory-x/panel.css'
  document.querySelector(`style[data-plugin-css="${tagId}"]`)?.remove()
  const style = document.createElement('style')
  style.dataset.plugin = 'dsh-memory-x'
  style.dataset.pluginCss = tagId
  style.textContent = PANEL_CSS
  document.head.appendChild(style)
  return () => style.remove()
}

function MemoryXIcon() {
  return h(
    'svg',
    {
      width: 18,
      height: 18,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.8,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
    h('path', { d: 'M9.5 3a3.5 3.5 0 0 0-3.4 4.3A3.5 3.5 0 0 0 4 10.5a3.5 3.5 0 0 0 1.4 2.8A3.5 3.5 0 0 0 7.5 20H11V3H9.5z' }),
    h('path', { d: 'M14.5 3a3.5 3.5 0 0 1 3.4 4.3A3.5 3.5 0 0 1 20 10.5a3.5 3.5 0 0 1-1.4 2.8A3.5 3.5 0 0 1 16.5 20H13V3h1.5z' }),
  )
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'cache-control': 'no-store',
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  })
  const data = (await res.json()) as T & { ok?: boolean; error?: string }
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`)
  }
  return data
}

function MemoryXPanel(props: { currentCwd?: () => string | undefined }) {
  const [status, setStatus] = useState<any>(null)
  const [selectedWing, setSelectedWing] = useState<string>('')
  const [brief, setBrief] = useState<any>(null)
  const [memories, setMemories] = useState<any[]>([])
  const [hallFilter, setHallFilter] = useState<string>('')
  const [subTab, setSubTab] = useState<'brief' | 'palace' | 'search' | 'write'>('brief')
  const [loading, setLoading] = useState<boolean>(false)
  const [evolving, setEvolving] = useState<boolean>(false)
  const [error, setError] = useState<string>('')
  const [copied, setCopied] = useState<boolean>(false)

  // Search / Code Mode state
  const [queryText, setQueryText] = useState<string>('')
  const [codeText, setCodeText] = useState<string>(
    'const hits = mem.search("Cordis", { limit: 5 });\nreturn hits.map(h => ({ id: h.id, hall: h.hall, title: h.title, score: Number(h.score.toFixed(2)) }));',
  )
  const [playgroundOut, setPlaygroundOut] = useState<string>('')

  // Write form state
  const [writeHall, setWriteHall] = useState<string>('pitfalls')
  const [writeRoom, setWriteRoom] = useState<string>('general')
  const [writeTitle, setWriteTitle] = useState<string>('')
  const [writeSummary, setWriteSummary] = useState<string>('')
  const [writeCause, setWriteCause] = useState<string>('')
  const [writePrevention, setWritePrevention] = useState<string>('')
  const [writeKeywords, setWriteKeywords] = useState<string>('')
  const [saving, setSaving] = useState<boolean>(false)
  const [saveNotice, setSaveNotice] = useState<string>('')

  const activeCwd = props.currentCwd?.()

  const loadAll = useCallback(
    async (explicitWing?: string) => {
      setLoading(true)
      setError('')
      try {
        const st = await fetchJson<any>(`${BASE}/status`)
        setStatus(st)
        if (st?.ok === false && st?.error) {
          setError(st.error)
          setLoading(false)
          return
        }

        const briefUrl = new URLSearchParams()
        const targetWing = explicitWing !== undefined ? explicitWing : selectedWing
        if (targetWing) briefUrl.set('wing', targetWing)
        else if (activeCwd) briefUrl.set('cwd', activeCwd)

        const b = await fetchJson<any>(`${BASE}/brief?${briefUrl.toString()}`)
        setBrief(b)
        const resolvedWing = targetWing || b.wing_slug || 'global'
        if (!targetWing && resolvedWing) setSelectedWing(resolvedWing)

        const memQ = new URLSearchParams({ limit: '80' })
        if (resolvedWing) memQ.set('wing', resolvedWing)
        if (hallFilter) memQ.set('hall', hallFilter)
        const m = await fetchJson<any>(`${BASE}/memories?${memQ.toString()}`)
        setMemories(Array.isArray(m?.items) ? m.items : [])
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    },
    [activeCwd, hallFilter, selectedWing],
  )

  useEffect(() => {
    void loadAll()
  }, [hallFilter])

  const onWingChange = (nextWing: string) => {
    setSelectedWing(nextWing)
    void loadAll(nextWing)
  }

  const onEvolve = async () => {
    setEvolving(true)
    setError('')
    try {
      const res = await fetchJson<any>(`${BASE}/evolve`, {
        method: 'POST',
        body: JSON.stringify({ wing_slug: selectedWing || undefined }),
      })
      setPlaygroundOut(JSON.stringify(res.report, null, 2))
      await loadAll(selectedWing)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setEvolving(false)
    }
  }

  const onRecall = async () => {
    if (!queryText.trim()) return
    setError('')
    try {
      const res = await fetchJson<any>(`${BASE}/recall`, {
        method: 'POST',
        body: JSON.stringify({
          query: queryText,
          wing_slug: selectedWing || undefined,
          cwd: activeCwd,
          limit: 8,
        }),
      })
      setPlaygroundOut(JSON.stringify(res, null, 2))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const onRunCode = async () => {
    if (!codeText.trim()) return
    setError('')
    try {
      const res = await fetchJson<any>(`${BASE}/code`, {
        method: 'POST',
        body: JSON.stringify({
          script: codeText,
          wing_slug: selectedWing || undefined,
          cwd: activeCwd,
          allow_write: false,
        }),
      })
      setPlaygroundOut(JSON.stringify(res, null, 2))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const onSaveMemory = async () => {
    if (!writeTitle.trim() || !writeSummary.trim()) return
    setSaving(true)
    setSaveNotice('')
    setError('')
    try {
      const res = await fetchJson<any>(`${BASE}/save`, {
        method: 'POST',
        body: JSON.stringify({
          wing_slug: selectedWing || undefined,
          cwd: activeCwd,
          room_slug: writeRoom || 'general',
          hall: writeHall,
          title: writeTitle,
          summary: writeSummary,
          cause: writeCause || undefined,
          prevention: writePrevention || undefined,
          keywords: writeKeywords || undefined,
        }),
      })
      setWriteTitle('')
      setWriteSummary('')
      setWriteCause('')
      setWritePrevention('')
      setWriteKeywords('')
      setSaveNotice(`已保存 [${res?.card?.id ?? 'ok'}]`)
      await loadAll(selectedWing)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const onCopyBrief = async () => {
    const text = brief?.combined || brief?.brief_markdown || ''
    if (!text) return
    try {
      await navigator.clipboard?.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  const stats = status?.stats
  const wings: Array<{ slug: string; name: string }> = Array.isArray(status?.wings) ? status.wings : []

  return h(
    'div',
    { className: 'mx-root' },
    h(
      'div',
      { className: 'mx-head' },
      h(
        'div',
        { className: 'mx-title-row' },
        h('h2', { className: 'mx-title' }, '🧠 MemoryX 记忆中枢'),
        status?.version ? h('span', { className: 'mx-badge' }, `v${status.version}`) : null,
        brief?.wing_slug ? h('span', { className: 'mx-muted' }, `当前 Wing: ${brief.wing_slug}`) : null,
      ),
      h(
        'div',
        { className: 'mx-row' },
        wings.length > 0
          ? h(
              'select',
              {
                className: 'mx-select',
                value: selectedWing || brief?.wing_slug || 'global',
                onChange: (e: any) => onWingChange(e.target.value),
              },
              wings.map((w) => h('option', { key: w.slug, value: w.slug }, `${w.name} (${w.slug})`)),
            )
          : null,
        h(
          'button',
          {
            className: 'mx-btn secondary',
            disabled: loading,
            onClick: () => void loadAll(selectedWing),
          },
          loading ? '加载中...' : zh.refresh,
        ),
        h(
          'button',
          { className: 'mx-btn', disabled: evolving, onClick: () => void onEvolve() },
          evolving ? zh.evolving : zh.evolve,
        ),
      ),
    ),

    error ? h('div', { className: 'mx-err', style: { marginTop: 10 } }, error) : null,

    stats
      ? h(
          'div',
          { className: 'mx-stats' },
          [
            ['活跃记忆卡片', stats.active_memories_count],
            ['L3 原文抽屉', stats.drawers_count],
            ['跨项目隧道', stats.tunnels_count],
            ['已替代旧决策', stats.superseded_memories_count],
            ['累计召回强化', stats.total_recalls],
            ['估算节省 Tokens', Number(stats.est_tokens_saved ?? 0).toLocaleString()],
          ].map(([label, val]) =>
            h(
              'div',
              { className: 'mx-stat-card', key: String(label) },
              h('div', { className: 'mx-stat-label' }, String(label)),
              h('div', { className: 'mx-stat-val' }, String(val ?? 0)),
            ),
          ),
        )
      : null,

    h(
      'div',
      { className: 'mx-tabs' },
      [
        ['brief', zh.subBrief],
        ['palace', `${zh.subPalace} (${memories.length})`],
        ['search', zh.subSearch],
        ['write', zh.subWrite],
      ].map(([id, label]) =>
        h(
          'button',
          {
            key: id,
            className: `mx-tab ${subTab === id ? 'active' : ''}`,
            onClick: () => setSubTab(id as any),
          },
          label,
        ),
      ),
    ),

    subTab === 'brief'
      ? h(
          'div',
          null,
          h(
            'div',
            { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 8 } },
            h(
              'span',
              { className: 'mx-muted' },
              `L0+L1 冷启动简报 · 约 ${brief?.est_tokens ?? 0} tokens（切工具/新会话免调研）`,
            ),
            h(
              'button',
              { className: 'mx-btn secondary', onClick: () => void onCopyBrief() },
              copied ? zh.copied : zh.copyBrief,
            ),
          ),
          h('pre', { className: 'mx-pre' }, brief?.combined || '暂无简报内容'),
        )
      : null,

    subTab === 'palace'
      ? h(
          'div',
          null,
          h(
            'div',
            { className: 'mx-row', style: { marginBottom: 10 } },
            h(
              'select',
              {
                className: 'mx-select',
                value: hallFilter,
                onChange: (e: any) => setHallFilter(e.target.value),
              },
              h('option', { value: '' }, '全部展厅 (All Halls)'),
              h('option', { value: 'pitfalls' }, 'pitfalls · 踩坑档案'),
              h('option', { value: 'golden_cases' }, 'golden_cases · 优秀案例'),
              h('option', { value: 'decisions' }, 'decisions · 核心决策'),
              h('option', { value: 'atlas' }, 'atlas · 项目全景'),
              h('option', { value: 'profile' }, 'profile · 偏好规范'),
              h('option', { value: 'episodes' }, 'episodes · 会话片段'),
            ),
          ),
          memories.length === 0
            ? h('div', { className: 'mx-muted' }, '当前作用域暂无记忆卡片。')
            : memories.map((m: any) =>
                h(
                  'div',
                  { className: 'mx-card', key: m.id },
                  h(
                    'div',
                    { className: 'mx-row', style: { marginBottom: 4 } },
                    h('span', { className: `mx-hall mx-hall-${m.hall}` }, m.hall),
                    h('strong', null, m.title),
                    h(
                      'span',
                      { className: 'mx-muted' },
                      `[${m.room_slug}] 召回 ${m.recall_count} · 强度 ${Number(m.strength ?? 1).toFixed(2)}`,
                    ),
                  ),
                  h('div', null, m.summary),
                  m.cause ? h('div', { className: 'mx-muted', style: { marginTop: 4 } }, `根因：${m.cause}`) : null,
                  m.prevention
                    ? h('div', { className: 'mx-muted', style: { marginTop: 2 } }, `避坑规则：${m.prevention}`)
                    : null,
                ),
              ),
        )
      : null,

    subTab === 'search'
      ? h(
          'div',
          null,
          h(
            'div',
            { className: 'mx-row', style: { marginBottom: 8 } },
            h('input', {
              className: 'mx-input',
              style: { flex: 1, minWidth: 200 },
              placeholder: '输入中英文关键词或代码标识符（如 Cordis / React#185）...',
              value: queryText,
              onChange: (e: any) => setQueryText(e.target.value),
              onKeyDown: (e: any) => {
                if (e.key === 'Enter') void onRecall()
              },
            }),
            h('button', { className: 'mx-btn secondary', onClick: () => void onRecall() }, zh.searchBtn),
          ),
          h('textarea', {
            className: 'mx-textarea',
            rows: 5,
            value: codeText,
            onChange: (e: any) => setCodeText(e.target.value),
          }),
          h(
            'div',
            { className: 'mx-row', style: { margin: '8px 0' } },
            h('button', { className: 'mx-btn', onClick: () => void onRunCode() }, zh.codeBtn),
            h('span', { className: 'mx-muted' }, '在纯 Rust Boa 沙箱中执行 mem.* 多跳查询，不污染对话上下文'),
          ),
          playgroundOut ? h('pre', { className: 'mx-pre' }, playgroundOut) : null,
        )
      : null,

    subTab === 'write'
      ? h(
          'div',
          { className: 'mx-form' },
          h(
            'div',
            { className: 'mx-row' },
            h(
              'select',
              {
                className: 'mx-select',
                value: writeHall,
                onChange: (e: any) => setWriteHall(e.target.value),
              },
              h('option', { value: 'pitfalls' }, 'pitfalls · 踩坑档案'),
              h('option', { value: 'golden_cases' }, 'golden_cases · 优秀案例'),
              h('option', { value: 'decisions' }, 'decisions · 核心决策'),
              h('option', { value: 'atlas' }, 'atlas · 项目全景'),
              h('option', { value: 'profile' }, 'profile · 偏好规范'),
            ),
            h('input', {
              className: 'mx-input',
              placeholder: 'Room 模块名（默认 general）',
              value: writeRoom,
              onChange: (e: any) => setWriteRoom(e.target.value),
            }),
          ),
          h('input', {
            className: 'mx-input',
            placeholder: '标题（必填，建议 40 字以内）',
            value: writeTitle,
            onChange: (e: any) => setWriteTitle(e.target.value),
          }),
          h('textarea', {
            className: 'mx-textarea',
            rows: 3,
            placeholder: '核心结论 / 经验总结（必填）',
            value: writeSummary,
            onChange: (e: any) => setWriteSummary(e.target.value),
          }),
          h('input', {
            className: 'mx-input',
            placeholder: '根因 cause（可选，踩坑/决策建议填）',
            value: writeCause,
            onChange: (e: any) => setWriteCause(e.target.value),
          }),
          h('input', {
            className: 'mx-input',
            placeholder: '避坑规则 prevention（可选）',
            value: writePrevention,
            onChange: (e: any) => setWritePrevention(e.target.value),
          }),
          h('input', {
            className: 'mx-input',
            placeholder: '关键词（英文逗号分隔，如 cordis,sqlite,cache）',
            value: writeKeywords,
            onChange: (e: any) => setWriteKeywords(e.target.value),
          }),
          h(
            'div',
            { className: 'mx-row' },
            h(
              'button',
              { className: 'mx-btn', disabled: saving, onClick: () => void onSaveMemory() },
              saving ? zh.saving : zh.saveBtn,
            ),
            saveNotice ? h('span', { className: 'mx-muted' }, saveNotice) : null,
          ),
        )
      : null,
  )
}

export function apply(ctx: ClientCtx): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-memory-x: locale')
  ctx.effect(injectStyles, 'dsh-memory-x: styles')

  const t = ctx.locale.bind(NS)

  // 1. Left sidebar icon + main dashboard panel
  try {
    ctx.slots.inject('main', () =>
      ctx.slots.register(
        {
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ currentCwd: () => resolveCurrentCwd(ctx) }),
        },
        MemoryXPanel,
      ),
    )
    ctx.slots.inject('sidebar.panellist', () =>
      ctx.slots.register(
        {
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 55,
          label: () => t('panel'),
          locale: NS,
        },
        MemoryXIcon,
      ),
    )
  } catch {
    // Host may omit sidebar slots in minimal builds.
  }

  // 2. Conversation top tab bar entry
  try {
    ctx.slots.inject('conversation.view', () =>
      ctx.slots.register(
        {
          name: 'conversation.view',
          id: PANEL_ID,
          order: 25,
          locale: NS,
          label: () => t('tab'),
        },
        (slotProps: { session?: { header?: { cwd?: string } }; cwd?: string }) =>
          h(MemoryXPanel, {
            currentCwd: () => slotProps?.session?.header?.cwd ?? slotProps?.cwd ?? resolveCurrentCwd(ctx),
          }),
      ),
    )
  } catch {
    // Host may omit conversation.view in older DSH builds.
  }
}
