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
}

const en = {
  panel: 'MemoryX',
  tab: 'MemoryX',
}

const HALL_META: Record<string, { label: string; color: string }> = {
  pitfalls: { label: '踩坑档案', color: '#f87171' },
  golden_cases: { label: '优秀案例', color: '#34d399' },
  decisions: { label: '核心决策', color: '#60a5fa' },
  atlas: { label: '项目全景', color: '#fbbf24' },
  profile: { label: '偏好规范', color: '#a78bfa' },
  episodes: { label: '会话片段', color: '#94a3b8' },
}

const WING_COLORS = ['#8b5cf6', '#34d399', '#60a5fa', '#fbbf24', '#f472b6', '#22d3ee']

const PANEL_CSS = `
.mx-root {
  height: 100%;
  overflow-y: auto;
  padding: 18px 22px 28px;
  color: var(--dsw-alias-label-primary, #e5e7eb);
  font-size: 13px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  box-sizing: border-box;
}
.mx-root * { box-sizing: border-box; }
.mx-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.mx-header-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.mx-header-title { margin: 0; font-size: 18px; font-weight: 650; letter-spacing: -0.01em; }
.mx-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.12));
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.22));
  color: var(--dsw-alias-label-secondary, #9ca3af);
}
.mx-dot-live {
  width: 7px; height: 7px; border-radius: 50%; background: #34d399;
  box-shadow: 0 0 8px rgba(52,211,153,0.65);
}
.mx-seg {
  display: inline-flex;
  flex-wrap: wrap;
  padding: 3px;
  gap: 2px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.08));
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
}
.mx-seg-btn {
  background: transparent;
  border: none;
  color: var(--dsw-alias-label-secondary, #9ca3af);
  padding: 5px 11px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.12s ease;
}
.mx-seg-btn:hover { color: var(--dsw-alias-label-primary, #f3f4f6); }
.mx-seg-btn.active {
  background: var(--dsw-alias-bg-layer-2, rgba(255,255,255,0.14));
  color: var(--dsw-alias-label-primary, #ffffff);
  box-shadow: 0 1px 2px rgba(0,0,0,0.18);
}
.mx-btn {
  background: var(--dsw-alias-label-primary, #f3f4f6);
  color: var(--dsw-alias-bg-base, #111827);
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.mx-btn.secondary {
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.1));
  color: var(--dsw-alias-label-primary, inherit);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.25));
}
.mx-btn.danger {
  background: rgba(239,68,68,0.14);
  color: #f87171;
  border: 1px solid rgba(239,68,68,0.3);
}
.mx-btn:disabled { opacity: 0.55; cursor: default; }
.mx-select, .mx-input, .mx-textarea {
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.08));
  color: var(--dsw-alias-label-primary, inherit);
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.25));
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  font-family: inherit;
}
.mx-textarea { width: 100%; font-family: ui-monospace, SFMono-Regular, monospace; }
.mx-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }

/* Bento Dashboard Layout */
.mx-bento-top {
  display: grid;
  grid-template-columns: 1.15fr 1.15fr 1fr;
  gap: 12px;
  margin-bottom: 12px;
}
.mx-bento-mid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 12px;
}
.mx-bento-bot {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 12px;
}
@media (max-width: 1120px) {
  .mx-bento-top { grid-template-columns: 1fr 1fr; }
  .mx-bento-bot { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 760px) {
  .mx-bento-top, .mx-bento-mid, .mx-bento-bot { grid-template-columns: 1fr; }
}
.mx-bento-card {
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.07));
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.mx-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.mx-card-title { font-size: 13px; font-weight: 600; }
.mx-card-sub { font-size: 11px; color: var(--dsw-alias-label-secondary, #9ca3af); }

/* 2x3 KPI Tiles */
.mx-kpi-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  height: 100%;
}
.mx-kpi-tile {
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.07));
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
  border-radius: 12px;
  padding: 12px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.mx-kpi-label { font-size: 11px; color: var(--dsw-alias-label-secondary, #9ca3af); margin-bottom: 4px; }
.mx-kpi-val { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; }
.mx-kpi-sub { font-size: 10px; color: var(--dsw-alias-label-secondary, #9ca3af); margin-top: 3px; }

/* Donut + Legend */
.mx-donut-wrap {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  flex: 1;
}
.mx-legend-grid {
  flex: 1;
  min-width: 190px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 14px;
}
.mx-legend-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.mx-legend-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
.mx-dot { width: 8px; height: 8px; border-radius: 3px; flex-shrink: 0; }
.mx-legend-name { font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mx-legend-sub { font-size: 10px; color: var(--dsw-alias-label-secondary, #9ca3af); }
.mx-legend-pct { font-size: 12px; font-weight: 600; }

/* Progress Rows */
.mx-dist-list { display: grid; gap: 10px; }
.mx-dist-row { cursor: pointer; padding: 3px 4px; border-radius: 6px; }
.mx-dist-row:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,0.08)); }
.mx-dist-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; margin-bottom: 4px; }
.mx-bar-track { height: 4px; border-radius: 999px; background: rgba(127,127,127,0.16); overflow: hidden; }
.mx-bar-fill { height: 100%; border-radius: 999px; }

/* Master-Detail Palace */
.mx-palace-grid {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 12px;
  align-items: start;
}
@media (max-width: 860px) { .mx-palace-grid { grid-template-columns: 1fr; } }
.mx-list-item {
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.06));
  border: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.2));
  border-radius: 10px;
  padding: 11px 13px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: border-color 0.12s ease;
}
.mx-list-item:hover { border-color: rgba(96,165,250,0.55); }
.mx-list-item.selected {
  border-color: #60a5fa;
  background: rgba(96,165,250,0.08);
}
.mx-hall-tag {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.mx-pre {
  background: rgba(0,0,0,0.22);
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
.mx-muted { color: var(--dsw-alias-label-secondary, #9ca3af); font-size: 12px; }
.mx-err {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(239,68,68,0.12);
  border: 1px solid rgba(239,68,68,0.32);
  color: #f87171;
  margin-bottom: 12px;
  font-size: 12px;
}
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

function formatCompact(n: number): string {
  const v = Number(n || 0)
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`
  return String(v)
}

function DonutChart(props: {
  segments: Array<{ label: string; value: number; color: string }>
  centerValue: string
  centerLabel: string
}) {
  const size = 132
  const stroke = 17
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const total = props.segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)

  let offset = 0
  const arcs =
    total <= 0
      ? []
      : props.segments
          .filter((s) => s.value > 0)
          .map((s) => {
            const len = (s.value / total) * c
            const seg = { ...s, len, offset }
            offset += len
            return seg
          })

  return h(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${size} ${size}`, style: { flexShrink: 0 } },
    h('circle', {
      cx: size / 2,
      cy: size / 2,
      r,
      fill: 'none',
      stroke: 'rgba(127,127,127,0.16)',
      strokeWidth: stroke,
    }),
    arcs.map((a) =>
      h('circle', {
        key: a.label,
        cx: size / 2,
        cy: size / 2,
        r,
        fill: 'none',
        stroke: a.color,
        strokeWidth: stroke,
        strokeDasharray: `${Math.max(1, a.len - 1.5)} ${c}`,
        strokeDashoffset: -a.offset,
        transform: `rotate(-90 ${size / 2} ${size / 2})`,
      }),
    ),
    h(
      'text',
      {
        x: size / 2,
        y: size / 2 - 2,
        textAnchor: 'middle',
        fill: 'var(--dsw-alias-label-primary, #f3f4f6)',
        fontSize: 18,
        fontWeight: 700,
      },
      props.centerValue,
    ),
    h(
      'text',
      {
        x: size / 2,
        y: size / 2 + 14,
        textAnchor: 'middle',
        fill: 'var(--dsw-alias-label-secondary, #9ca3af)',
        fontSize: 10,
      },
      props.centerLabel,
    ),
  )
}

function BarChart7d(props: {
  days: Array<{ date: string; new_memories: number; tokens_saved: number }>
  metric: 'tokens' | 'memories'
}) {
  const w = 310
  const ht = 152
  const padL = 36
  const padR = 8
  const padT = 12
  const padB = 22
  const innerW = w - padL - padR
  const innerH = ht - padT - padB

  const vals = props.days.map((d) => (props.metric === 'tokens' ? d.tokens_saved : d.new_memories))
  const maxVal = Math.max(1, ...vals)
  const step = innerW / Math.max(1, props.days.length)
  const barW = Math.min(20, step * 0.56)

  return h(
    'svg',
    { viewBox: `0 0 ${w} ${ht}`, style: { width: '100%', height: '156px' } },
    [0, 0.5, 1].map((ratio) => {
      const y = padT + innerH * (1 - ratio)
      const label = ratio === 0 ? '0' : formatCompact(Math.round(maxVal * ratio))
      return h(
        'g',
        { key: String(ratio) },
        h('line', {
          x1: padL,
          y1: y,
          x2: w - padR,
          y2: y,
          stroke: 'rgba(127,127,127,0.16)',
          strokeDasharray: ratio === 0 ? undefined : '3 3',
        }),
        h(
          'text',
          {
            x: padL - 5,
            y: y + 3,
            textAnchor: 'end',
            fill: 'var(--dsw-alias-label-secondary, #9ca3af)',
            fontSize: 9,
          },
          label,
        ),
      )
    }),
    props.days.map((d, i) => {
      const v = vals[i] ?? 0
      const bh = v > 0 ? Math.max(3, (v / maxVal) * innerH) : 0
      const x = padL + i * step + (step - barW) / 2
      const y = padT + innerH - bh
      const showTick = i === 0 || i === 3 || i === props.days.length - 1
      return h(
        'g',
        { key: d.date },
        bh > 0
          ? h('rect', {
              x,
              y,
              width: barW,
              height: bh,
              rx: 3,
              fill: props.metric === 'tokens' ? '#3b82f6' : '#34d399',
            })
          : null,
        showTick
          ? h(
              'text',
              {
                x: x + barW / 2,
                y: ht - 6,
                textAnchor: 'middle',
                fill: 'var(--dsw-alias-label-secondary, #9ca3af)',
                fontSize: 9,
              },
              d.date.slice(5),
            )
          : null,
      )
    }),
  )
}

function Heatmap42d(props: {
  days: Array<{ date: string; new_memories: number; new_drawers: number; tokens_saved: number }>
  metric: 'activity' | 'tokens'
}) {
  const cell = 17
  const gap = 4
  const cols = 7
  const rows = 6
  const vals = props.days.map((d) =>
    props.metric === 'tokens' ? d.tokens_saved : d.new_memories + d.new_drawers,
  )
  const maxVal = Math.max(1, ...vals)

  const colorFor = (v: number) => {
    if (v <= 0) return 'rgba(127,127,127,0.16)'
    const r = v / maxVal
    if (r < 0.25) return '#1e3a8a'
    if (r < 0.55) return '#1d4ed8'
    if (r < 0.8) return '#2563eb'
    return '#60a5fa'
  }

  return h(
    'div',
    null,
    h(
      'svg',
      {
        viewBox: `0 0 ${cols * (cell + gap)} ${rows * (cell + gap)}`,
        style: { width: '100%', maxWidth: '215px', height: 'auto', display: 'block', margin: '4px auto 8px' },
      },
      props.days.slice(0, 42).map((d, idx) => {
        const col = idx % cols
        const row = Math.floor(idx / cols)
        const v = vals[idx] ?? 0
        return h('rect', {
          key: d.date,
          x: col * (cell + gap),
          y: row * (cell + gap),
          width: cell,
          height: cell,
          rx: 4,
          fill: colorFor(v),
        })
      }),
    ),
    h(
      'div',
      { className: 'mx-row', style: { justifyContent: 'flex-end', gap: 4 } },
      h('span', { className: 'mx-card-sub' }, '少'),
      ['rgba(127,127,127,0.16)', '#1e3a8a', '#1d4ed8', '#2563eb', '#60a5fa'].map((c) =>
        h('span', {
          key: c,
          style: { width: 10, height: 10, borderRadius: 2, background: c, display: 'inline-block' },
        }),
      ),
      h('span', { className: 'mx-card-sub' }, '多'),
    ),
  )
}

function MemoryXPanel(props: { currentCwd?: () => string | undefined }) {
  const [view, setView] = useState<'overview' | 'palace' | 'brief' | 'search' | 'setup'>('overview')
  const [analytics, setAnalytics] = useState<any>(null)
  const [version, setVersion] = useState<string>('')
  const [selectedWing, setSelectedWing] = useState<string>('')
  const [brief, setBrief] = useState<any>(null)
  const [memories, setMemories] = useState<any[]>([])
  const [hallFilter, setHallFilter] = useState<string>('')
  const [memSearch, setMemSearch] = useState<string>('')
  const [selectedCardId, setSelectedCardId] = useState<string>('')
  const [drawerCache, setDrawerCache] = useState<Record<string, any>>({})
  const [showWriteBox, setShowWriteBox] = useState<boolean>(false)
  const [setupInfo, setSetupInfo] = useState<any>(null)

  const [barMetric, setBarMetric] = useState<'tokens' | 'memories'>('tokens')
  const [heatMetric, setHeatMetric] = useState<'activity' | 'tokens'>('activity')

  const [loading, setLoading] = useState<boolean>(false)
  const [evolving, setEvolving] = useState<boolean>(false)
  const [error, setError] = useState<string>('')
  const [notice, setNotice] = useState<string>('')
  const [copiedKey, setCopiedKey] = useState<string>('')

  // Search & Code Mode
  const [queryText, setQueryText] = useState<string>('')
  const [recallHits, setRecallHits] = useState<any[] | null>(null)
  const [codeText, setCodeText] = useState<string>(
    'const hits = mem.search("Cordis", { limit: 6 });\nreturn hits.map(h => ({ id: h.id, hall: h.hall, title: h.title, score: Number(h.score.toFixed(2)) }));',
  )
  const [codeOut, setCodeOut] = useState<string>('')

  // Write form
  const [writeHall, setWriteHall] = useState<string>('pitfalls')
  const [writeRoom, setWriteRoom] = useState<string>('general')
  const [writeTitle, setWriteTitle] = useState<string>('')
  const [writeSummary, setWriteSummary] = useState<string>('')
  const [writeCause, setWriteCause] = useState<string>('')
  const [writePrevention, setWritePrevention] = useState<string>('')
  const [writeKeywords, setWriteKeywords] = useState<string>('')
  const [saving, setSaving] = useState<boolean>(false)

  const activeCwd = props.currentCwd?.()

  const copyText = async (key: string, text: string) => {
    if (!text) return
    try {
      await navigator.clipboard?.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(''), 1500)
    } catch {
      // ignore
    }
  }

  const loadAll = useCallback(
    async (explicitWing?: string) => {
      setLoading(true)
      setError('')
      try {
        const anRes = await fetchJson<any>(`${BASE}/analytics`)
        if (anRes?.ok === false) {
          setError(anRes.error || 'Daemon unavailable')
          setLoading(false)
          return
        }
        setVersion(anRes.version || '')
        setAnalytics(anRes.analytics)

        const briefQ = new URLSearchParams()
        const targetWing = explicitWing !== undefined ? explicitWing : selectedWing
        if (targetWing) briefQ.set('wing', targetWing)
        else if (activeCwd) briefQ.set('cwd', activeCwd)

        const b = await fetchJson<any>(`${BASE}/brief?${briefQ.toString()}`)
        setBrief(b)
        const resolvedWing = targetWing || b.wing_slug || 'global'
        if (!targetWing && resolvedWing) setSelectedWing(resolvedWing)

        const memQ = new URLSearchParams({ limit: '100' })
        if (resolvedWing) memQ.set('wing', resolvedWing)
        if (hallFilter) memQ.set('hall', hallFilter)
        const m = await fetchJson<any>(`${BASE}/memories?${memQ.toString()}`)
        const list = Array.isArray(m?.items) ? m.items : []
        setMemories(list)
        if (list.length > 0 && !list.some((x: any) => x.id === selectedCardId)) {
          setSelectedCardId(list[0].id)
        } else if (list.length === 0) {
          setSelectedCardId('')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    },
    [activeCwd, hallFilter, selectedCardId, selectedWing],
  )

  useEffect(() => {
    void loadAll()
  }, [hallFilter])

  useEffect(() => {
    if (view === 'setup' && !setupInfo) {
      fetchJson<any>(`${BASE}/setup`)
        .then((res) => setSetupInfo(res))
        .catch(() => {})
    }
  }, [view, setupInfo])

  const onWingSelect = (wing: string, jumpToPalace = false) => {
    setSelectedWing(wing)
    if (jumpToPalace) setView('palace')
    void loadAll(wing)
  }

  const onEvolve = async () => {
    setEvolving(true)
    setError('')
    setNotice('')
    try {
      const res = await fetchJson<any>(`${BASE}/evolve`, {
        method: 'POST',
        body: JSON.stringify({ wing_slug: selectedWing || undefined }),
      })
      const r = res.report || {}
      setNotice(
        `自进化完成：合并 ${r.merged_duplicates ?? 0} · 替代 ${r.superseded_conflicts ?? 0} · 跨项目晋升 ${r.promoted_global ?? 0} · 同步 Vault ${r.vault_files_written ?? 0} 文件`,
      )
      await loadAll(selectedWing)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setEvolving(false)
    }
  }

  const onLoadDrawer = async (drawerId: string) => {
    if (!drawerId || drawerCache[drawerId]) return
    try {
      const res = await fetchJson<any>(`${BASE}/drawer?id=${encodeURIComponent(drawerId)}`)
      if (res?.drawer) {
        setDrawerCache((prev: Record<string, any>) => ({ ...prev, [drawerId]: res.drawer }))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const onDeleteOrArchive = async (id: string, kind: 'archive' | 'delete') => {
    setError('')
    try {
      await fetchJson<any>(`${BASE}/memory/${kind}`, {
        method: 'POST',
        body: JSON.stringify({ id }),
      })
      setNotice(kind === 'delete' ? `已彻底删除 ${id}` : `已归档 ${id}`)
      await loadAll(selectedWing)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const onSaveMemory = async () => {
    if (!writeTitle.trim() || !writeSummary.trim()) return
    setSaving(true)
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
      setShowWriteBox(false)
      setSelectedCardId(res?.card?.id || '')
      setNotice(`已写入 [${res?.card?.id ?? 'ok'}]`)
      await loadAll(selectedWing)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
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
          limit: 10,
        }),
      })
      setRecallHits(Array.isArray(res?.hits) ? res.hits : [])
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
      setCodeOut(JSON.stringify(res, null, 2))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const stats = analytics?.stats
  const wings: Array<{ slug: string; name: string; memories_count: number; drawers_count: number; tokens_saved: number }> =
    Array.isArray(analytics?.wing_breakdown) ? analytics.wing_breakdown : []
  const hallBreakdown: Array<{ hall: string; label_zh: string; count: number; percent: number }> =
    Array.isArray(analytics?.hall_breakdown) ? analytics.hall_breakdown : []
  const health = analytics?.health || { active_fresh: 0, active_reinforced: 0, superseded: 0, archived: 0 }
  const topKeywords: Array<[string, number]> = Array.isArray(analytics?.top_keywords) ? analytics.top_keywords : []
  const recentTunnels: Array<any> = Array.isArray(analytics?.recent_tunnels) ? analytics.recent_tunnels : []

  const filteredMemories = memories.filter((m: any) => {
    if (!memSearch.trim()) return true
    const q = memSearch.toLowerCase()
    return (
      String(m.title || '').toLowerCase().includes(q) ||
      String(m.summary || '').toLowerCase().includes(q) ||
      (Array.isArray(m.keywords) && m.keywords.some((k: string) => k.toLowerCase().includes(q)))
    )
  })
  const activeCard = filteredMemories.find((m: any) => m.id === selectedCardId) || filteredMemories[0] || null

  return h(
    'div',
    { className: 'mx-root' },
    // Header
    h(
      'div',
      { className: 'mx-header' },
      h(
        'div',
        { className: 'mx-header-left' },
        h('h2', { className: 'mx-header-title' }, 'MemoryX 记忆中枢'),
        version ? h('span', { className: 'mx-pill' }, h('span', { className: 'mx-dot-live' }), `v${version}`) : null,
        wings.length > 0
          ? h(
              'select',
              {
                className: 'mx-select',
                value: selectedWing || brief?.wing_slug || 'global',
                onChange: (e: any) => onWingSelect(e.target.value),
              },
              wings.map((w) => h('option', { key: w.slug, value: w.slug }, `${w.name} (${w.slug})`)),
            )
          : null,
      ),
      h(
        'div',
        { className: 'mx-row' },
        h(
          'div',
          { className: 'mx-seg' },
          [
            ['overview', '总览仪表盘'],
            ['palace', `记忆宫殿 (${memories.length})`],
            ['brief', 'L1 简报'],
            ['search', '检索 & Code Mode'],
            ['setup', '多宿主接入'],
          ].map(([id, label]) =>
            h(
              'button',
              {
                key: id,
                className: `mx-seg-btn ${view === id ? 'active' : ''}`,
                onClick: () => setView(id as any),
              },
              label,
            ),
          ),
        ),
        h(
          'button',
          { className: 'mx-btn secondary', disabled: loading, onClick: () => void loadAll(selectedWing) },
          loading ? '加载中...' : '刷新',
        ),
        h(
          'button',
          { className: 'mx-btn', disabled: evolving, onClick: () => void onEvolve() },
          evolving ? '整理中...' : '自进化整理',
        ),
      ),
    ),

    error ? h('div', { className: 'mx-err' }, error) : null,
    notice
      ? h(
          'div',
          {
            className: 'mx-bento-card',
            style: { marginBottom: 12, padding: '8px 12px', borderColor: 'rgba(52,211,153,0.4)' },
          },
          h('span', { style: { fontSize: 12, color: '#34d399' } }, notice),
        )
      : null,

    // VIEW 1: Bento Overview Dashboard
    view === 'overview' && analytics
      ? h(
          'div',
          null,
          // Row 1: 2x3 KPIs + 7d Bar Chart + 42d Heatmap
          h(
            'div',
            { className: 'mx-bento-top' },
            h(
              'div',
              { className: 'mx-kpi-grid' },
              [
                ['活跃记忆', String(stats?.active_memories_count ?? 0), `展厅覆盖 ${hallBreakdown.filter((x) => x.count > 0).length}/6`],
                ['估算省 Token', formatCompact(stats?.est_tokens_saved ?? 0), `已替代旧决策 ${stats?.superseded_memories_count ?? 0}`],
                ['L3 原文抽屉', String(stats?.drawers_count ?? 0), '不可变原文保真'],
                ['累计召回强化', String(stats?.total_recalls ?? 0), `已强化卡片 ${health.active_reinforced}`],
                ['跨项目隧道', String(stats?.tunnels_count ?? 0), `项目 Wing ${stats?.wings_count ?? 0} 个`],
                ['L1 简报体积', `${brief?.est_tokens ?? 0}`, '约 Tokens / 会话'],
              ].map(([label, val, sub]) =>
                h(
                  'div',
                  { className: 'mx-kpi-tile', key: label },
                  h('div', { className: 'mx-kpi-label' }, label),
                  h('div', { className: 'mx-kpi-val' }, val),
                  h('div', { className: 'mx-kpi-sub' }, sub),
                ),
              ),
            ),

            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '近 7 天动态'),
                h(
                  'div',
                  { className: 'mx-seg' },
                  [
                    ['tokens', '省 Token'],
                    ['memories', '新增记忆'],
                  ].map(([k, lbl]) =>
                    h(
                      'button',
                      {
                        key: k,
                        className: `mx-seg-btn ${barMetric === k ? 'active' : ''}`,
                        style: { padding: '2px 8px', fontSize: 11 },
                        onClick: () => setBarMetric(k as any),
                      },
                      lbl,
                    ),
                  ),
                ),
              ),
              h(BarChart7d, { days: analytics.daily_7d || [], metric: barMetric }),
            ),

            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '42 天活跃度'),
                h(
                  'div',
                  { className: 'mx-seg' },
                  [
                    ['activity', '写入'],
                    ['tokens', 'Token'],
                  ].map(([k, lbl]) =>
                    h(
                      'button',
                      {
                        key: k,
                        className: `mx-seg-btn ${heatMetric === k ? 'active' : ''}`,
                        style: { padding: '2px 8px', fontSize: 11 },
                        onClick: () => setHeatMetric(k as any),
                      },
                      lbl,
                    ),
                  ),
                ),
              ),
              h(Heatmap42d, { days: analytics.heatmap_42d || [], metric: heatMetric }),
            ),
          ),

          // Row 2: Two Donut Cards
          h(
            'div',
            { className: 'mx-bento-mid' },
            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '宫殿展厅分布'),
                h('span', { className: 'mx-card-sub' }, `共 ${stats?.active_memories_count ?? 0} 条活跃卡片`),
              ),
              h(
                'div',
                { className: 'mx-donut-wrap' },
                h(DonutChart, {
                  centerValue: String(stats?.active_memories_count ?? 0),
                  centerLabel: '活跃记忆',
                  segments: hallBreakdown.map((x) => ({
                    label: x.hall,
                    value: x.count,
                    color: HALL_META[x.hall]?.color ?? '#94a3b8',
                  })),
                }),
                h(
                  'div',
                  { className: 'mx-legend-grid' },
                  hallBreakdown.map((x) =>
                    h(
                      'div',
                      { className: 'mx-legend-item', key: x.hall },
                      h(
                        'div',
                        { className: 'mx-legend-left' },
                        h('span', {
                          className: 'mx-dot',
                          style: { background: HALL_META[x.hall]?.color ?? '#94a3b8' },
                        }),
                        h(
                          'div',
                          null,
                          h('div', { className: 'mx-legend-name' }, x.label_zh),
                          h('div', { className: 'mx-legend-sub' }, `${x.count} 条`),
                        ),
                      ),
                      h('span', { className: 'mx-legend-pct' }, `${x.percent}%`),
                    ),
                  ),
                ),
              ),
            ),

            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '记忆健康与代谢'),
                h('span', { className: 'mx-card-sub' }, '双时态 + 艾宾浩斯强化'),
              ),
              h(
                'div',
                { className: 'mx-donut-wrap' },
                h(DonutChart, {
                  centerValue: String(
                    health.active_fresh + health.active_reinforced + health.superseded + health.archived,
                  ),
                  centerLabel: '总生命周期',
                  segments: [
                    { label: '已强化', value: health.active_reinforced, color: '#34d399' },
                    { label: '新录入', value: health.active_fresh, color: '#60a5fa' },
                    { label: '已替代', value: health.superseded, color: '#fbbf24' },
                    { label: '已归档', value: health.archived, color: '#94a3b8' },
                  ],
                }),
                h(
                  'div',
                  { className: 'mx-legend-grid' },
                  [
                    ['已强化记忆', health.active_reinforced, '#34d399', '命中并加固'],
                    ['待强化新卡', health.active_fresh, '#60a5fa', '活跃待命中'],
                    ['已双时态替代', health.superseded, '#fbbf24', '保留可追溯'],
                    ['已合并归档', health.archived, '#94a3b8', '去重沉底'],
                  ].map(([name, val, col, sub]) =>
                    h(
                      'div',
                      { className: 'mx-legend-item', key: String(name) },
                      h(
                        'div',
                        { className: 'mx-legend-left' },
                        h('span', { className: 'mx-dot', style: { background: String(col) } }),
                        h(
                          'div',
                          null,
                          h('div', { className: 'mx-legend-name' }, String(name)),
                          h('div', { className: 'mx-legend-sub' }, String(sub)),
                        ),
                      ),
                      h('span', { className: 'mx-legend-pct' }, String(val)),
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Row 3: Wings + Keywords + Tunnels
          h(
            'div',
            { className: 'mx-bento-bot' },
            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '项目分布 (Wings)'),
                h('span', { className: 'mx-card-sub' }, `${wings.length} 个项目`),
              ),
              h(
                'div',
                { className: 'mx-dist-list' },
                (() => {
                  const maxW = Math.max(1, ...wings.map((w) => w.memories_count + w.drawers_count))
                  return wings.slice(0, 6).map((w, idx) => {
                    const tot = w.memories_count + w.drawers_count
                    const col = WING_COLORS[idx % WING_COLORS.length]
                    return h(
                      'div',
                      {
                        className: 'mx-dist-row',
                        key: w.slug,
                        onClick: () => onWingSelect(w.slug, true),
                      },
                      h(
                        'div',
                        { className: 'mx-dist-top' },
                        h(
                          'div',
                          { className: 'mx-row', style: { gap: 6 } },
                          h('span', { className: 'mx-dot', style: { background: col } }),
                          h('span', null, w.name),
                        ),
                        h('span', { className: 'mx-muted' }, `${w.memories_count} 卡 · ${w.drawers_count} 抽屉`),
                      ),
                      h(
                        'div',
                        { className: 'mx-bar-track' },
                        h('div', {
                          className: 'mx-bar-fill',
                          style: { width: `${Math.max(4, (tot / maxW) * 100)}%`, background: col },
                        }),
                      ),
                    )
                  })
                })(),
              ),
            ),

            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '高频概念词'),
                h('span', { className: 'mx-card-sub' }, `${topKeywords.length} 个标签`),
              ),
              topKeywords.length === 0
                ? h('div', { className: 'mx-muted' }, '写入或自动提炼记忆后展示关键词分布。')
                : h(
                    'div',
                    { className: 'mx-dist-list' },
                    (() => {
                      const maxK = Math.max(1, ...topKeywords.map((k) => k[1]))
                      return topKeywords.slice(0, 6).map(([kw, cnt], idx) => {
                        const col = WING_COLORS[(idx + 2) % WING_COLORS.length]
                        return h(
                          'div',
                          { className: 'mx-dist-row', key: kw },
                          h(
                            'div',
                            { className: 'mx-dist-top' },
                            h(
                              'div',
                              { className: 'mx-row', style: { gap: 6 } },
                              h('span', { className: 'mx-dot', style: { background: col } }),
                              h('span', null, kw),
                            ),
                            h('span', { className: 'mx-muted' }, `×${cnt}`),
                          ),
                          h(
                            'div',
                            { className: 'mx-bar-track' },
                            h('div', {
                              className: 'mx-bar-fill',
                              style: { width: `${Math.max(6, (cnt / maxK) * 100)}%`, background: col },
                            }),
                          ),
                        )
                      })
                    })(),
                  ),
            ),

            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '跨项目经验隧道'),
                h('span', { className: 'mx-card-sub' }, `${recentTunnels.length} 条连接`),
              ),
              recentTunnels.length === 0
                ? h(
                    'div',
                    { className: 'mx-muted' },
                    '当多个项目出现相似踩坑或新决策替代旧决策时，点击「自进化整理」将自动建立跨项目隧道。',
                  )
                : h(
                    'div',
                    { className: 'mx-dist-list' },
                    recentTunnels.slice(0, 5).map((t) =>
                      h(
                        'div',
                        { key: t.id, style: { fontSize: 12, paddingBottom: 4, borderBottom: '1px solid rgba(127,127,127,0.12)' } },
                        h('div', { style: { fontWeight: 600 } }, `${t.relation}`),
                        h('div', { className: 'mx-muted' }, t.note || `${t.from_memory_id.slice(0, 10)} → ${t.to_memory_id.slice(0, 10)}`),
                      ),
                    ),
                  ),
            ),
          ),
        )
      : null,

    // VIEW 2: Master-Detail Palace Explorer
    view === 'palace'
      ? h(
          'div',
          null,
          h(
            'div',
            { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 12 } },
            h(
              'div',
              { className: 'mx-row' },
              h(
                'div',
                { className: 'mx-seg' },
                [['', '全部'], ...Object.entries(HALL_META).map(([k, v]) => [k, v.label])].map(([id, lbl]) =>
                  h(
                    'button',
                    {
                      key: id,
                      className: `mx-seg-btn ${hallFilter === id ? 'active' : ''}`,
                      onClick: () => setHallFilter(id),
                    },
                    lbl,
                  ),
                ),
              ),
              h('input', {
                className: 'mx-input',
                placeholder: '筛选标题 / 关键词...',
                value: memSearch,
                onChange: (e: any) => setMemSearch(e.target.value),
              }),
            ),
            h(
              'button',
              { className: 'mx-btn', onClick: () => setShowWriteBox(!showWriteBox) },
              showWriteBox ? '收起录入' : '+ 写入新记忆',
            ),
          ),

          showWriteBox
            ? h(
                'div',
                { className: 'mx-bento-card', style: { marginBottom: 12 } },
                h(
                  'div',
                  { className: 'mx-row', style: { marginBottom: 8 } },
                  h(
                    'select',
                    { className: 'mx-select', value: writeHall, onChange: (e: any) => setWriteHall(e.target.value) },
                    Object.entries(HALL_META)
                      .filter(([k]) => k !== 'episodes')
                      .map(([k, v]) => h('option', { key: k, value: k }, `${k} · ${v.label}`)),
                  ),
                  h('input', {
                    className: 'mx-input',
                    placeholder: 'Room 模块（默认 general）',
                    value: writeRoom,
                    onChange: (e: any) => setWriteRoom(e.target.value),
                  }),
                  h('input', {
                    className: 'mx-input',
                    style: { flex: 1, minWidth: 200 },
                    placeholder: '标题（必填）',
                    value: writeTitle,
                    onChange: (e: any) => setWriteTitle(e.target.value),
                  }),
                ),
                h('textarea', {
                  className: 'mx-textarea',
                  rows: 2,
                  placeholder: '核心经验 / 避坑结论 / 决策内容（必填）',
                  value: writeSummary,
                  onChange: (e: any) => setWriteSummary(e.target.value),
                }),
                h(
                  'div',
                  { className: 'mx-row', style: { marginTop: 8 } },
                  h('input', {
                    className: 'mx-input',
                    style: { flex: 1 },
                    placeholder: '根因 cause（可选）',
                    value: writeCause,
                    onChange: (e: any) => setWriteCause(e.target.value),
                  }),
                  h('input', {
                    className: 'mx-input',
                    style: { flex: 1 },
                    placeholder: '防复发规则 prevention（可选）',
                    value: writePrevention,
                    onChange: (e: any) => setWritePrevention(e.target.value),
                  }),
                  h('input', {
                    className: 'mx-input',
                    placeholder: '关键词（逗号分隔）',
                    value: writeKeywords,
                    onChange: (e: any) => setWriteKeywords(e.target.value),
                  }),
                  h(
                    'button',
                    { className: 'mx-btn', disabled: saving, onClick: () => void onSaveMemory() },
                    saving ? '保存中...' : '保存卡片',
                  ),
                ),
              )
            : null,

          h(
            'div',
            { className: 'mx-palace-grid' },
            h(
              'div',
              null,
              filteredMemories.length === 0
                ? h('div', { className: 'mx-bento-card mx-muted' }, '当前过滤条件下暂无记忆卡片。')
                : filteredMemories.map((m: any) => {
                    const meta = HALL_META[m.hall] || { label: m.hall, color: '#94a3b8' }
                    const isSel = activeCard?.id === m.id
                    return h(
                      'div',
                      {
                        key: m.id,
                        className: `mx-list-item ${isSel ? 'selected' : ''}`,
                        onClick: () => setSelectedCardId(m.id),
                      },
                      h(
                        'div',
                        { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 4 } },
                        h(
                          'span',
                          { className: 'mx-hall-tag', style: { background: `${meta.color}22`, color: meta.color } },
                          meta.label,
                        ),
                        h('span', { className: 'mx-muted' }, `${m.room_slug} · 召回 ${m.recall_count}`),
                      ),
                      h('div', { style: { fontWeight: 600, marginBottom: 3 } }, m.title),
                      h('div', { className: 'mx-muted' }, String(m.summary || '').slice(0, 110)),
                    )
                  }),
            ),

            activeCard
              ? h(
                  'div',
                  { className: 'mx-bento-card' },
                  h(
                    'div',
                    { className: 'mx-card-head' },
                    h(
                      'div',
                      null,
                      h('div', { style: { fontSize: 15, fontWeight: 700 } }, activeCard.title),
                      h(
                        'div',
                        { className: 'mx-card-sub' },
                        `${activeCard.id} · Wing=${activeCard.wing_slug} · Room=${activeCard.room_slug} · 强度=${Number(activeCard.strength ?? 1).toFixed(2)}`,
                      ),
                    ),
                    h(
                      'div',
                      { className: 'mx-row' },
                      h(
                        'button',
                        { className: 'mx-btn secondary', onClick: () => void onDeleteOrArchive(activeCard.id, 'archive') },
                        '归档',
                      ),
                      h(
                        'button',
                        { className: 'mx-btn danger', onClick: () => void onDeleteOrArchive(activeCard.id, 'delete') },
                        '删除',
                      ),
                    ),
                  ),
                  h('div', { style: { marginBottom: 10 } }, activeCard.summary),
                  activeCard.body && activeCard.body !== activeCard.summary
                    ? h('pre', { className: 'mx-pre', style: { marginBottom: 10 } }, activeCard.body)
                    : null,
                  activeCard.cause
                    ? h('div', { style: { marginBottom: 6 } }, h('strong', null, '根因：'), activeCard.cause)
                    : null,
                  activeCard.outcome
                    ? h('div', { style: { marginBottom: 6 } }, h('strong', null, '结果：'), activeCard.outcome)
                    : null,
                  activeCard.prevention
                    ? h('div', { style: { marginBottom: 8 } }, h('strong', null, '避坑规则：'), activeCard.prevention)
                    : null,
                  Array.isArray(activeCard.keywords) && activeCard.keywords.length > 0
                    ? h(
                        'div',
                        { className: 'mx-row', style: { marginBottom: 10 } },
                        activeCard.keywords.map((k: string) => h('span', { className: 'mx-pill', key: k }, `#${k}`)),
                      )
                    : null,
                  activeCard.drawer_id
                    ? h(
                        'div',
                        { style: { borderTop: '1px solid rgba(127,127,127,0.2)', paddingTop: 10, marginTop: 6 } },
                        h(
                          'div',
                          { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 6 } },
                          h('span', { className: 'mx-muted' }, `L3 原文证据抽屉: ${activeCard.drawer_id}`),
                          !drawerCache[activeCard.drawer_id]
                            ? h(
                                'button',
                                {
                                  className: 'mx-btn secondary',
                                  onClick: () => void onLoadDrawer(activeCard.drawer_id),
                                },
                                '展开原文证据',
                              )
                            : null,
                        ),
                        drawerCache[activeCard.drawer_id]
                          ? h('pre', { className: 'mx-pre' }, drawerCache[activeCard.drawer_id].content)
                          : null,
                      )
                    : null,
                )
              : h('div', { className: 'mx-bento-card mx-muted' }, '左侧选择一张记忆卡片即可查看因果详情、原文证据与管理操作。'),
          ),
        )
      : null,

    // VIEW 3: L1 Brief
    view === 'brief'
      ? h(
          'div',
          { className: 'mx-bento-card' },
          h(
            'div',
            { className: 'mx-card-head' },
            h(
              'div',
              null,
              h('div', { className: 'mx-card-title' }, `L0 + L1 冷启动简报 · ${brief?.wing_slug ?? 'global'}`),
              h(
                'div',
                { className: 'mx-card-sub' },
                `约 ${brief?.est_tokens ?? 0} tokens（每次新开会话或切换 Claude Code / Cursor / Antigravity 时自动挂载，避免重复扫描代码库）`,
              ),
            ),
            h(
              'button',
              { className: 'mx-btn secondary', onClick: () => void copyText('brief', brief?.combined || '') },
              copiedKey === 'brief' ? '已复制' : '复制简报',
            ),
          ),
          h('pre', { className: 'mx-pre' }, brief?.combined || '暂无简报内容'),
        )
      : null,

    // VIEW 4: Recall & Code Mode
    view === 'search'
      ? h(
          'div',
          { className: 'mx-bento-mid' },
          h(
            'div',
            { className: 'mx-bento-card' },
            h('div', { className: 'mx-card-head' }, h('span', { className: 'mx-card-title' }, '混合检索调试 (BM25 + 向量 + 衰减)')),
            h(
              'div',
              { className: 'mx-row', style: { marginBottom: 10 } },
              h('input', {
                className: 'mx-input',
                style: { flex: 1 },
                placeholder: '输入中英文或代码标识符...',
                value: queryText,
                onChange: (e: any) => setQueryText(e.target.value),
                onKeyDown: (e: any) => {
                  if (e.key === 'Enter') void onRecall()
                },
              }),
              h('button', { className: 'mx-btn', onClick: () => void onRecall() }, '检索'),
            ),
            recallHits === null
              ? h('div', { className: 'mx-muted' }, '输入关键词测试混合召回与 RRF 分数拆解。')
              : recallHits.length === 0
                ? h('div', { className: 'mx-muted' }, '未命中记忆。')
                : recallHits.map((hit: any) =>
                    h(
                      'div',
                      { className: 'mx-list-item', key: hit.memory.id },
                      h(
                        'div',
                        { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 4 } },
                        h('strong', null, hit.memory.title),
                        h('span', { className: 'mx-pill' }, `score ${Number(hit.score).toFixed(2)}`),
                      ),
                      h('div', { className: 'mx-muted', style: { marginBottom: 4 } }, hit.memory.summary),
                      h(
                        'div',
                        { className: 'mx-card-sub' },
                        `FTS=#${hit.breakdown?.fts_rank ?? '-'} · Vec=#${hit.breakdown?.vec_rank ?? '-'} · Scope=${hit.breakdown?.scope_boost}x · Decay=${Number(hit.breakdown?.decay_factor ?? 1).toFixed(2)}`,
                      ),
                    ),
                  ),
          ),

          h(
            'div',
            { className: 'mx-bento-card' },
            h(
              'div',
              { className: 'mx-card-head' },
              h('span', { className: 'mx-card-title' }, 'Code Mode 沙箱 (Boa JS)'),
              h(
                'div',
                { className: 'mx-row' },
                [
                  ['高危踩坑', 'return mem.search("pitfall", { hall: "pitfalls", limit: 5 }).map(x => x.title);'],
                  ['全局统计', 'return mem.stats();'],
                ].map(([lbl, script]) =>
                  h(
                    'button',
                    {
                      key: lbl,
                      className: 'mx-btn secondary',
                      style: { padding: '3px 8px', fontSize: 11 },
                      onClick: () => setCodeText(script),
                    },
                    lbl,
                  ),
                ),
              ),
            ),
            h('textarea', {
              className: 'mx-textarea',
              rows: 6,
              value: codeText,
              onChange: (e: any) => setCodeText(e.target.value),
            }),
            h(
              'div',
              { className: 'mx-row', style: { margin: '8px 0' } },
              h('button', { className: 'mx-btn', onClick: () => void onRunCode() }, '执行沙箱脚本'),
              h('span', { className: 'mx-card-sub' }, '零文件系统/网络权限，仅暴露 mem.* SDK'),
            ),
            codeOut ? h('pre', { className: 'mx-pre' }, codeOut) : null,
          ),
        )
      : null,

    // VIEW 5: Multi-Host MCP Setup
    view === 'setup'
      ? h(
          'div',
          { className: 'mx-bento-mid' },
          [
            ['Claude Code (CLI 一步接入)', 'claude', setupInfo?.claude_code || '加载中...'],
            ['Cursor (~/.cursor/mcp.json)', 'cursor', setupInfo?.cursor || '加载中...'],
            ['Antigravity MCP 配置', 'antigravity', setupInfo?.antigravity || '加载中...'],
            ['Obsidian Markdown 知识库目录', 'vault', setupInfo?.vault_dir || '~/.memoryx/vault'],
          ].map(([title, key, content]) =>
            h(
              'div',
              { className: 'mx-bento-card', key: String(key) },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, String(title)),
                h(
                  'button',
                  {
                    className: 'mx-btn secondary',
                    onClick: () => void copyText(String(key), String(content)),
                  },
                  copiedKey === key ? '已复制' : '复制',
                ),
              ),
              h('pre', { className: 'mx-pre' }, String(content)),
            ),
          ),
        )
      : null,
  )
}

export function apply(ctx: ClientCtx): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-memory-x: locale')
  ctx.effect(injectStyles, 'dsh-memory-x: styles')

  const t = ctx.locale.bind(NS)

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
