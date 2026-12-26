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

const PLATFORM_META: Record<string, { label: string; color: string }> = {
  dsh: { label: 'DSH', color: '#38bdf8' },
  antigravity: { label: 'Antigravity', color: '#c084fc' },
  'claude-code': { label: 'Claude Code', color: '#fb923c' },
  cursor: { label: 'Cursor', color: '#34d399' },
  codex: { label: 'Codex', color: '#a3e635' },
  'memoryx-evolve': { label: '自进化', color: '#fbbf24' },
  'memoryx-agent': { label: '海马体', color: '#f472b6' },
  'memoryx-ingest': { label: '冷启动编译', color: '#2dd4bf' },
  'code-mode': { label: 'Code Mode', color: '#22d3ee' },
  cli: { label: 'CLI', color: '#94a3b8' },
  mcp: { label: 'MCP', color: '#818cf8' },
}

function getPlatformMeta(host?: string): { label: string; color: string } {
  const key = String(host || 'memoryx').toLowerCase()
  return PLATFORM_META[key] || { label: key || 'MemoryX', color: '#94a3b8' }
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 1120px) {
  .mx-bento-top { grid-template-columns: 1fr 1fr; }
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
.mx-host-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid rgba(127,127,127,0.28);
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.mx-galaxy-wrap {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: 12px;
  align-items: stretch;
}
@media (max-width: 980px) { .mx-galaxy-wrap { grid-template-columns: 1fr; } }
.mx-galaxy-canvas {
  position: relative;
  border-radius: 12px;
  border: 1px solid rgba(148,163,184,0.22);
  background: radial-gradient(circle at 50% 45%, #111b33 0%, #070b14 68%, #04060c 100%);
  overflow: hidden;
  min-height: 490px;
  user-select: none;
}
.mx-wikilink {
  display: inline;
  color: #a78bfa;
  border-bottom: 1px dashed rgba(167,139,250,0.65);
  cursor: pointer;
  padding: 0 2px;
  border-radius: 3px;
}
.mx-wikilink:hover { background: rgba(167,139,250,0.16); color: #ddd6fe; }
.mx-link-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 9px;
  border-radius: 8px;
  border: 1px solid rgba(127,127,127,0.2);
  background: rgba(127,127,127,0.06);
  cursor: pointer;
  font-size: 12px;
}
.mx-link-chip:hover { border-color: rgba(167,139,250,0.6); background: rgba(167,139,250,0.1); }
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
[data-conversation-scroll]:has([data-mx-surface]) > [data-composer-seat]:not(:has([data-approval-key],[data-plan-review-key])),
[data-conversation-content]:has([data-mx-surface]) [data-width-handle] {
  display: none !important;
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
  const text = await res.text()
  let data: (T & { ok?: boolean; error?: string }) | null = null
  if (text.trim().length > 0) {
    try {
      data = JSON.parse(text) as T & { ok?: boolean; error?: string }
    } catch {
      data = null
    }
  }
  if (!res.ok) {
    const fallbackMsg = text.trim() || res.statusText || `HTTP ${res.status}`
    throw new Error(data?.error || `HTTP ${res.status}: ${fallbackMsg}`)
  }
  if (data === null) {
    throw new Error(`Invalid JSON response from ${url}`)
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

function PlatformBadge(props: { host?: string }) {
  const pm = getPlatformMeta(props.host)
  return h(
    'span',
    {
      className: 'mx-host-badge',
      style: {
        borderColor: `${pm.color}55`,
        color: pm.color,
        background: `${pm.color}16`,
      },
    },
    h('span', { style: { width: 5, height: 5, borderRadius: '50%', background: pm.color } }),
    pm.label,
  )
}

function renderWikilinkText(text: string, onNavigate: (target: string) => void) {
  if (!text) return null
  const parts: any[] = []
  const re = /\[\[([^\]]+)\]\]/g
  let lastIdx = 0
  let match: RegExpExecArray | null
  let keyIdx = 0
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index))
    }
    const raw = match[1]
    const [targetRaw, aliasRaw] = raw.split('|')
    const target = (targetRaw || '').trim()
    const display = (aliasRaw || targetRaw || '').trim()
    parts.push(
      h(
        'span',
        {
          key: `wl-${keyIdx++}`,
          className: 'mx-wikilink',
          title: `跳转到关联笔记: ${target}`,
          onClick: (e: any) => {
            e.stopPropagation()
            onNavigate(target)
          },
        },
        `[[${display}]]`,
      ),
    )
    lastIdx = match.index + match[0].length
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx))
  }
  return parts
}

function ObsidianNoteInspector(props: {
  card: any
  noteDetail?: any
  drawerCache: Record<string, any>
  onLoadDrawer: (drawerId: string) => void
  onNavigateTarget: (targetOrId: string) => void
  onFocusInGraph?: (cardId: string) => void
  onOpenInPalace?: (card: any) => void
}) {
  const [showMarkdown, setShowMarkdown] = useState<boolean>(false)
  const card = props.noteDetail?.card || props.card
  if (!card) return null
  const hallMeta = HALL_META[card.hall] || { label: card.hall, color: '#94a3b8' }
  const outgoing: any[] = Array.isArray(props.noteDetail?.outgoing_links) ? props.noteDetail.outgoing_links : []
  const backlinks: any[] = Array.isArray(props.noteDetail?.backlinks) ? props.noteDetail.backlinks : []
  const drawer = props.noteDetail?.drawer || (card.drawer_id ? props.drawerCache[card.drawer_id] : null)

  return h(
    'div',
    { className: 'mx-bento-card', style: { height: '100%', overflowY: 'auto', maxHeight: 620 } },
    h(
      'div',
      { className: 'mx-card-head', style: { alignItems: 'flex-start', flexWrap: 'wrap' } },
      h(
        'div',
        { style: { minWidth: 0, flex: 1 } },
        h(
          'div',
          { className: 'mx-row', style: { marginBottom: 6, gap: 6 } },
          h(
            'span',
            { className: 'mx-hall-tag', style: { background: `${hallMeta.color}22`, color: hallMeta.color } },
            hallMeta.label,
          ),
          h(PlatformBadge, { host: card.source_host }),
          h('span', { className: 'mx-pill' }, `${card.wing_slug} / ${card.room_slug}`),
        ),
        h('div', { style: { fontSize: 15, fontWeight: 700, lineHeight: 1.35 } }, card.title),
        h(
          'div',
          { className: 'mx-card-sub', style: { marginTop: 3 } },
          `${card.id} · 强度=${Number(card.strength ?? 1).toFixed(2)} · 召回=${card.recall_count ?? 0} · ${card.status ?? 'active'}`,
        ),
      ),
      h(
        'div',
        { className: 'mx-row', style: { gap: 6 } },
        props.onFocusInGraph
          ? h(
              'button',
              { className: 'mx-btn secondary', onClick: () => props.onFocusInGraph!(card.id) },
              '星系定位',
            )
          : null,
        props.onOpenInPalace
          ? h(
              'button',
              { className: 'mx-btn secondary', onClick: () => props.onOpenInPalace!(card) },
              '在宫殿打开',
            )
          : null,
        props.noteDetail?.markdown
          ? h(
              'button',
              { className: 'mx-btn secondary', onClick: () => setShowMarkdown(!showMarkdown) },
              showMarkdown ? '渲染视图' : 'Obsidian 源码',
            )
          : null,
      ),
    ),

    showMarkdown && props.noteDetail?.markdown
      ? h('pre', { className: 'mx-pre' }, props.noteDetail.markdown)
      : h(
          'div',
          null,
          h('div', { style: { marginBottom: 10, fontSize: 13 } }, renderWikilinkText(String(card.summary || ''), props.onNavigateTarget)),
          card.body && card.body !== card.summary
            ? h('div', { className: 'mx-pre', style: { marginBottom: 10, fontFamily: 'inherit', whiteSpace: 'pre-wrap' } }, renderWikilinkText(String(card.body), props.onNavigateTarget))
            : null,
          card.cause
            ? h('div', { style: { marginBottom: 6, fontSize: 12 } }, h('strong', null, '根因：'), card.cause)
            : null,
          card.outcome
            ? h('div', { style: { marginBottom: 6, fontSize: 12 } }, h('strong', null, '结果：'), card.outcome)
            : null,
          card.prevention
            ? h('div', { style: { marginBottom: 8, fontSize: 12 } }, h('strong', null, '避坑规则：'), renderWikilinkText(String(card.prevention), props.onNavigateTarget))
            : null,
          Array.isArray(card.keywords) && card.keywords.length > 0
            ? h(
                'div',
                { className: 'mx-row', style: { marginBottom: 10 } },
                card.keywords.map((k: string) => h('span', { className: 'mx-pill', key: k }, `#${k}`)),
              )
            : null,

          (outgoing.length > 0 || backlinks.length > 0)
            ? h(
                'div',
                { style: { borderTop: '1px solid rgba(127,127,127,0.2)', paddingTop: 10, marginTop: 8, display: 'grid', gap: 10 } },
                outgoing.length > 0
                  ? h(
                      'div',
                      null,
                      h('div', { className: 'mx-card-sub', style: { marginBottom: 5, fontWeight: 600 } }, `出链 Outgoing Links (${outgoing.length})`),
                      h(
                        'div',
                        { style: { display: 'grid', gap: 5 } },
                        outgoing.map((r: any) =>
                          h(
                            'div',
                            {
                              key: `out-${r.id}-${r.relation}`,
                              className: 'mx-link-chip',
                              onClick: () => props.onNavigateTarget(r.id),
                            },
                            h(
                              'div',
                              { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                              h('span', { style: { color: '#a78bfa', marginRight: 6 } }, `→ ${r.relation}`),
                              r.title,
                            ),
                            h(PlatformBadge, { host: r.source_host }),
                          ),
                        ),
                      ),
                    )
                  : null,
                backlinks.length > 0
                  ? h(
                      'div',
                      null,
                      h('div', { className: 'mx-card-sub', style: { marginBottom: 5, fontWeight: 600 } }, `反向链接 Backlinks (${backlinks.length})`),
                      h(
                        'div',
                        { style: { display: 'grid', gap: 5 } },
                        backlinks.map((r: any) =>
                          h(
                            'div',
                            {
                              key: `in-${r.id}-${r.relation}`,
                              className: 'mx-link-chip',
                              onClick: () => props.onNavigateTarget(r.id),
                            },
                            h(
                              'div',
                              { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                              h('span', { style: { color: '#34d399', marginRight: 6 } }, `← ${r.relation}`),
                              r.title,
                            ),
                            h(PlatformBadge, { host: r.source_host }),
                          ),
                        ),
                      ),
                    )
                  : null,
              )
            : null,

          card.drawer_id
            ? h(
                'div',
                { style: { borderTop: '1px solid rgba(127,127,127,0.2)', paddingTop: 10, marginTop: 10 } },
                h(
                  'div',
                  { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 6 } },
                  h('span', { className: 'mx-muted' }, `L3 原文证据抽屉: ${card.drawer_id}`),
                  !drawer
                    ? h(
                        'button',
                        {
                          className: 'mx-btn secondary',
                          onClick: () => void props.onLoadDrawer(card.drawer_id),
                        },
                        '展开原文证据',
                      )
                    : null,
                ),
                drawer ? h('pre', { className: 'mx-pre' }, drawer.content) : null,
              )
            : null,
        ),
  )
}

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

function computeGalaxyLayout(nodes: any[], edges: any[]): Record<string, { x: number; y: number }> {
  const W = 800
  const H = 520
  const cx = W / 2
  const cy = H / 2
  const pos: Record<string, { x: number; y: number; vx: number; vy: number }> = {}
  const wingList = [...new Set(nodes.map((n) => String(n.wing_slug || 'global')))]

  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i]
    const wIdx = Math.max(0, wingList.indexOf(String(n.wing_slug || 'global')))
    const wingAngle = (wIdx / Math.max(1, wingList.length)) * Math.PI * 2
    const seed = hashStr(String(n.id || i))
    const localAngle = ((seed % 360) * Math.PI) / 180
    const clusterR = wingList.length <= 1 ? 0 : 115
    const spread = 55 + (seed % 85)
    pos[n.id] = {
      x: cx + Math.cos(wingAngle) * clusterR + Math.cos(localAngle) * spread,
      y: cy + Math.sin(wingAngle) * (clusterR * 0.72) + Math.sin(localAngle) * (spread * 0.72),
      vx: 0,
      vy: 0,
    }
  }

  for (let iter = 0; iter < 38; iter += 1) {
    const damp = 0.82 - iter * 0.008
    for (let i = 0; i < nodes.length; i += 1) {
      const a = pos[nodes[i].id]
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = pos[nodes[j].id]
        let dx = a.x - b.x
        let dy = a.y - b.y
        const d2 = dx * dx + dy * dy + 64
        const d = Math.sqrt(d2)
        const f = 2100 / d2
        dx = (dx / d) * f
        dy = (dy / d) * f
        a.vx += dx
        a.vy += dy
        b.vx -= dx
        b.vy -= dy
      }
      a.vx += (cx - a.x) * 0.015
      a.vy += (cy - a.y) * 0.015
    }

    for (const e of edges) {
      const a = pos[e.source]
      const b = pos[e.target]
      if (!a || !b) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dist = Math.sqrt(dx * dx + dy * dy) || 1
      const w = Number(e.weight ?? 0.6)
      const targetLen = w >= 0.9 ? 76 : 108
      const f = (dist - targetLen) * 0.045 * w
      const fx = (dx / dist) * f
      const fy = (dy / dist) * f
      a.vx += fx
      a.vy += fy
      b.vx -= fx
      b.vy -= fy
    }

    for (const n of nodes) {
      const p = pos[n.id]
      p.x = Math.max(44, Math.min(W - 44, p.x + p.vx * 0.65))
      p.y = Math.max(42, Math.min(H - 42, p.y + p.vy * 0.65))
      p.vx *= damp
      p.vy *= damp
    }
  }

  const out: Record<string, { x: number; y: number }> = {}
  for (const n of nodes) {
    out[n.id] = { x: pos[n.id].x, y: pos[n.id].y }
  }
  return out
}

const STARFIELD = Array.from({ length: 34 }, (_, idx) => ({
  x: ((idx * 197 + 43) % 780) + 10,
  y: ((idx * 313 + 71) % 500) + 10,
  r: idx % 5 === 0 ? 1.4 : 0.85,
  op: 0.16 + ((idx * 17) % 25) / 100,
}))

function GalaxyGraphView(props: {
  graph: any
  loading: boolean
  wingFilter: string
  hostFilter: string
  wings: Array<{ slug: string; name: string }>
  selectedNodeId: string
  noteCache: Record<string, any>
  drawerCache: Record<string, any>
  onWingFilterChange: (w: string) => void
  onHostFilterChange: (h: string) => void
  onSelectNode: (id: string) => void
  onLoadDrawer: (drawerId: string) => void
  onOpenInPalace: (card: any) => void
  onRefresh: () => void
}) {
  const [colorBy, setColorBy] = useState<'hall' | 'platform'>('hall')
  const [hoverId, setHoverId] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [dragStart, setDragStart] = useState<{ x: number; y: number; px: number; py: number } | null>(null)

  const nodes: any[] = Array.isArray(props.graph?.nodes) ? props.graph.nodes : []
  const edges: any[] = Array.isArray(props.graph?.edges) ? props.graph.edges : []
  const platforms: string[] = Array.isArray(props.graph?.platforms) ? props.graph.platforms : []
  const layout = computeGalaxyLayout(nodes, edges)

  const activeId = props.selectedNodeId || nodes[0]?.id || ''
  const focusId = hoverId || activeId
  const neighborSet = new Set<string>()
  if (focusId) {
    neighborSet.add(focusId)
    for (const e of edges) {
      if (e.source === focusId) neighborSet.add(e.target)
      if (e.target === focusId) neighborSet.add(e.source)
    }
  }

  const q = searchTerm.trim().toLowerCase()
  const activeNode = nodes.find((n) => n.id === activeId) || null
  const activeDetail = activeNode ? props.noteCache[activeNode.id] : undefined

  const navigateTarget = (targetOrId: string) => {
    const clean = targetOrId.trim().toLowerCase()
    const match = nodes.find(
      (n) => String(n.id).toLowerCase() === clean || String(n.title).toLowerCase() === clean,
    )
    if (match) {
      props.onSelectNode(match.id)
    } else if (targetOrId.startsWith('mem_')) {
      props.onSelectNode(targetOrId)
    }
  }

  const colorOf = (n: any) =>
    colorBy === 'platform'
      ? getPlatformMeta(n.source_host).color
      : (HALL_META[n.hall]?.color ?? '#94a3b8')

  const legendItems =
    colorBy === 'platform'
      ? Object.entries(PLATFORM_META).slice(0, 6).map(([k, v]) => [k, v.label, v.color])
      : Object.entries(HALL_META).map(([k, v]) => [k, v.label, v.color])

  return h(
    'div',
    null,
    h(
      'div',
      { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 12 } },
      h(
        'div',
        { className: 'mx-row' },
        h(
          'select',
          {
            className: 'mx-select',
            value: props.wingFilter,
            onChange: (e: any) => props.onWingFilterChange(e.target.value),
          },
          h('option', { value: '' }, '全部星域 (All Wings)'),
          props.wings.map((w) => h('option', { key: w.slug, value: w.slug }, `${w.name} (${w.slug})`)),
        ),
        h(
          'select',
          {
            className: 'mx-select',
            value: props.hostFilter,
            onChange: (e: any) => props.onHostFilterChange(e.target.value),
          },
          h('option', { value: '' }, '全部 Agent 平台'),
          platforms.map((p) => h('option', { key: p, value: p }, getPlatformMeta(p).label)),
        ),
        h(
          'div',
          { className: 'mx-seg' },
          [
            ['hall', '按展厅着色'],
            ['platform', '按 Agent 平台着色'],
          ].map(([id, lbl]) =>
            h(
              'button',
              {
                key: id,
                className: `mx-seg-btn ${colorBy === id ? 'active' : ''}`,
                onClick: () => setColorBy(id as any),
              },
              lbl,
            ),
          ),
        ),
        h('input', {
          className: 'mx-input',
          placeholder: '高亮恒星节点...',
          value: searchTerm,
          onChange: (e: any) => setSearchTerm(e.target.value),
        }),
      ),
      h(
        'div',
        { className: 'mx-row', style: { gap: 6 } },
        h('span', { className: 'mx-pill' }, `${nodes.length} 恒星 · ${edges.length} 引力线`),
        h('button', { className: 'mx-btn secondary', onClick: () => setZoom((z: number) => Math.min(2.6, z + 0.25)) }, '+'),
        h('button', { className: 'mx-btn secondary', onClick: () => setZoom((z: number) => Math.max(0.5, z - 0.25)) }, '-'),
        h(
          'button',
          {
            className: 'mx-btn secondary',
            onClick: () => {
              setZoom(1)
              setPan({ x: 0, y: 0 })
            },
          },
          '重置视角',
        ),
        h('button', { className: 'mx-btn secondary', disabled: props.loading, onClick: props.onRefresh }, '同步星图'),
      ),
    ),

    nodes.length === 0
      ? h('div', { className: 'mx-bento-card mx-muted' }, '当前筛选条件下暂无记忆恒星，切换到「全部星域」或在对话中产生新记忆后将自动生成星系图谱。')
      : h(
          'div',
          { className: 'mx-galaxy-wrap' },
          h(
            'div',
            {
              className: 'mx-galaxy-canvas',
              onMouseDown: (e: any) => setDragStart({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }),
              onMouseMove: (e: any) => {
                if (!dragStart) return
                setPan({ x: dragStart.px + (e.clientX - dragStart.x), y: dragStart.py + (e.clientY - dragStart.y) })
              },
              onMouseUp: () => setDragStart(null),
              onMouseLeave: () => setDragStart(null),
              onWheel: (e: any) => {
                e.preventDefault()
                const delta = e.deltaY < 0 ? 0.12 : -0.12
                setZoom((z: number) => Math.max(0.5, Math.min(2.6, Number((z + delta).toFixed(2)))))
              },
            },
            h(
              'svg',
              { viewBox: '0 0 800 520', style: { width: '100%', height: '100%', display: 'block', cursor: dragStart ? 'grabbing' : 'grab' } },
              h(
                'defs',
                null,
                h(
                  'filter',
                  { id: 'mx-glow', x: '-40%', y: '-40%', width: '180%', height: '180%' },
                  h('feGaussianBlur', { stdDeviation: 3, result: 'blur' }),
                  h('feMerge', null, h('feMergeNode', { in: 'blur' }), h('feMergeNode', { in: 'SourceGraphic' })),
                ),
              ),
              STARFIELD.map((s, idx) =>
                h('circle', { key: `sf-${idx}`, cx: s.x, cy: s.y, r: s.r, fill: '#cbd5e1', opacity: s.op }),
              ),
              h(
                'g',
                {
                  transform: `translate(${400 + pan.x}, ${260 + pan.y}) scale(${zoom}) translate(-400, -260)`,
                },
                edges.map((e, idx) => {
                  const p1 = layout[e.source]
                  const p2 = layout[e.target]
                  if (!p1 || !p2) return null
                  const isConnected = focusId && (e.source === focusId || e.target === focusId)
                  const stroke =
                    e.relation === 'supersedes'
                      ? '#fbbf24'
                      : e.relation === 'similar_pitfall' || e.relation === 'reusable_pattern'
                        ? '#38bdf8'
                        : e.relation === 'related'
                          ? '#a78bfa'
                          : '#64748b'
                  const opacity = hoverId ? (isConnected ? 0.92 : 0.1) : isConnected ? 0.85 : e.weight >= 0.9 ? 0.48 : 0.22
                  return h('line', {
                    key: `ed-${idx}`,
                    x1: p1.x,
                    y1: p1.y,
                    x2: p2.x,
                    y2: p2.y,
                    stroke,
                    strokeWidth: isConnected ? 1.9 : e.weight >= 0.9 ? 1.2 : 0.8,
                    strokeDasharray: e.relation === 'supersedes' || e.weight < 0.6 ? '3 3' : undefined,
                    opacity,
                  })
                }),
                nodes.map((n) => {
                  const p = layout[n.id]
                  if (!p) return null
                  const col = colorOf(n)
                  const isSel = n.id === activeId
                  const isHover = n.id === hoverId
                  const isMatch = q ? String(n.title || '').toLowerCase().includes(q) : true
                  const inNeighborhood = !hoverId || neighborSet.has(n.id)
                  const op = !isMatch ? 0.16 : inNeighborhood ? 1 : 0.24
                  const hubBoost = Number(n.hub_score ?? 0) * 4.2
                  const radius = Math.min(16, 5 + Math.sqrt((n.degree ?? 0) + 1) * 1.5 + Number(n.importance ?? 0.7) * 2.0 + hubBoost)
                  const isHub = Number(n.hub_score ?? 0) >= 0.75
                  const showLabel = isSel || isHover || isHub || (q && isMatch) || (n.degree ?? 0) >= 2 || nodes.length <= 16
                  return h(
                    'g',
                    {
                      key: n.id,
                      transform: `translate(${p.x}, ${p.y})`,
                      style: { cursor: 'pointer', opacity: op },
                      onMouseEnter: () => setHoverId(n.id),
                      onMouseLeave: () => setHoverId(''),
                      onClick: (ev: any) => {
                        ev.stopPropagation()
                        props.onSelectNode(n.id)
                      },
                    },
                    (isSel || isHover || isHub)
                      ? h('circle', { r: radius + (isHub ? 7 : 6), fill: col, opacity: isSel || isHover ? 0.24 : 0.12, filter: 'url(#mx-glow)' })
                      : null,
                    h('circle', {
                      r: radius,
                      fill: col,
                      stroke: isSel ? '#ffffff' : 'rgba(15,23,42,0.85)',
                      strokeWidth: isSel ? 2.2 : 1.2,
                    }),
                    showLabel
                      ? h(
                          'text',
                          {
                            y: radius + 12,
                            textAnchor: 'middle',
                            fontSize: isSel || isHover ? 11 : 9.5,
                            fontWeight: isSel ? 700 : 500,
                            fill: isSel ? '#f8fafc' : '#cbd5e1',
                            style: { pointerEvents: 'none', textShadow: '0 1px 3px #020617' },
                          },
                          String(n.title || '').slice(0, 22),
                        )
                      : null,
                  )
                }),
              ),
            ),
            h(
              'div',
              {
                style: {
                  position: 'absolute',
                  left: 10,
                  bottom: 10,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  padding: '5px 8px',
                  borderRadius: 8,
                  background: 'rgba(2,6,23,0.72)',
                  border: '1px solid rgba(148,163,184,0.2)',
                  pointerEvents: 'none',
                },
              },
              legendItems.map(([k, lbl, col]) =>
                h(
                  'span',
                  { key: String(k), style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#cbd5e1' } },
                  h('span', { style: { width: 7, height: 7, borderRadius: '50%', background: String(col) } }),
                  String(lbl),
                ),
              ),
            ),
          ),

          activeNode
            ? h(ObsidianNoteInspector, {
                card: activeNode,
                noteDetail: activeDetail,
                drawerCache: props.drawerCache,
                onLoadDrawer: props.onLoadDrawer,
                onNavigateTarget: navigateTarget,
                onOpenInPalace: props.onOpenInPalace,
              })
            : h('div', { className: 'mx-bento-card mx-muted' }, '点击星图中的任意恒星即可预览双链笔记与来源平台。'),
        ),
  )
}

function MemoryXPanel(props: { currentCwd?: () => string | undefined }) {
  const [view, setView] = useState<'overview' | 'graph' | 'palace' | 'brief' | 'search' | 'agent' | 'setup'>('overview')
  const [agentStatus, setAgentStatus] = useState<any>(null)
  const [agentSaving, setAgentSaving] = useState<boolean>(false)
  const [agentRunOut, setAgentRunOut] = useState<string>('')
  const [agentModelRef, setAgentModelRef] = useState<string>('')
  const [agentBudgetInput, setAgentBudgetInput] = useState<string>('0')
  const [lintReport, setLintReport] = useState<any>(null)
  const [lintLoading, setLintLoading] = useState<boolean>(false)
  const [analytics, setAnalytics] = useState<any>(null)
  const [version, setVersion] = useState<string>('')
  const [selectedWing, setSelectedWing] = useState<string>('')
  const [brief, setBrief] = useState<any>(null)
  const [memories, setMemories] = useState<any[]>([])
  const [hallFilter, setHallFilter] = useState<string>('')
  const [hostFilter, setHostFilter] = useState<string>('')
  const [memSearch, setMemSearch] = useState<string>('')
  const [selectedCardId, setSelectedCardId] = useState<string>('')
  const [graphData, setGraphData] = useState<any>(null)
  const [graphLoading, setGraphLoading] = useState<boolean>(false)
  const [graphWingFilter, setGraphWingFilter] = useState<string>('')
  const [graphHostFilter, setGraphHostFilter] = useState<string>('')
  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string>('')
  const [noteCache, setNoteCache] = useState<Record<string, any>>({})
  const [drawerCache, setDrawerCache] = useState<Record<string, any>>({})
  const [setupInfo, setSetupInfo] = useState<any>(null)

  const [barMetric, setBarMetric] = useState<'tokens' | 'memories'>('tokens')
  const [heatMetric, setHeatMetric] = useState<'activity' | 'tokens'>('activity')

  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string>('')
  const [copiedKey, setCopiedKey] = useState<string>('')

  // Search & Code Mode
  const [queryText, setQueryText] = useState<string>('')
  const [recallHits, setRecallHits] = useState<any[] | null>(null)
  const [codeText, setCodeText] = useState<string>(
    'const hits = mem.search("Cordis", { limit: 6 });\nreturn hits.map(h => ({ id: h.id, hall: h.hall, title: h.title, score: Number(h.score.toFixed(2)) }));',
  )
  const [codeOut, setCodeOut] = useState<string>('')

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

  const loadNote = useCallback(
    async (id: string) => {
      if (!id || noteCache[id]) return
      try {
        const res = await fetchJson<any>(`${BASE}/note?id=${encodeURIComponent(id)}`)
        if (res?.note) {
          setNoteCache((prev: Record<string, any>) => ({ ...prev, [id]: res.note }))
        }
      } catch {
        // Fallback to card preview if daemon is older
      }
    },
    [noteCache],
  )

  const loadGraph = useCallback(
    async (wingOvr?: string, hostOvr?: string) => {
      setGraphLoading(true)
      try {
        const q = new URLSearchParams({ limit: '160' })
        const w = wingOvr !== undefined ? wingOvr : graphWingFilter
        const ho = hostOvr !== undefined ? hostOvr : graphHostFilter
        if (w) q.set('wing', w)
        if (ho) q.set('host', ho)
        const res = await fetchJson<any>(`${BASE}/graph?${q.toString()}`)
        const g = res?.graph
        setGraphData(g)
        const nodes: any[] = Array.isArray(g?.nodes) ? g.nodes : []
        if (nodes.length > 0 && !nodes.some((n) => n.id === selectedGraphNodeId)) {
          const top = [...nodes].sort((a, b) => (b.degree ?? 0) - (a.degree ?? 0))[0]
          setSelectedGraphNodeId(top.id)
          void loadNote(top.id)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setGraphLoading(false)
      }
    },
    [graphHostFilter, graphWingFilter, loadNote, selectedGraphNodeId],
  )

  useEffect(() => {
    void loadAll()
  }, [hallFilter])

  const loadAgentStatus = useCallback(async () => {
    try {
      const res = await fetchJson<any>(`${BASE}/agent/config`)
      setAgentStatus(res)
      const p = String(res?.config?.provider ?? '').trim()
      const m = String(res?.config?.model ?? '').trim()
      setAgentModelRef(p && m ? `${p}/${m}` : m)
      setAgentBudgetInput(String(res?.config?.dailyTokenBudget ?? 0))
    } catch {
      // ignore
    }
  }, [])

  const saveAgentPatch = async (patch: Record<string, unknown>) => {
    setAgentSaving(true)
    try {
      const res = await fetchJson<any>(`${BASE}/agent/config`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      })
      setAgentStatus(res)
      const p = String(res?.config?.provider ?? '').trim()
      const m = String(res?.config?.model ?? '').trim()
      setAgentModelRef(p && m ? `${p}/${m}` : m)
      setAgentBudgetInput(String(res?.config?.dailyTokenBudget ?? 0))
    } catch (err) {
      setAgentRunOut(`保存失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setAgentSaving(false)
    }
  }

  const runAgentSleepNow = async () => {
    setAgentSaving(true)
    setAgentRunOut('海马体正在后台整理记忆...')
    try {
      const res = await fetchJson<any>(`${BASE}/agent/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ wing_slug: selectedWing || undefined }),
      })
      setAgentRunOut(JSON.stringify(res, null, 2))
      void loadAgentStatus()
      void loadAll(selectedWing)
    } catch (err) {
      setAgentRunOut(`整理失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setAgentSaving(false)
    }
  }

  const runLintAudit = async (autoFix: boolean) => {
    setLintLoading(true)
    try {
      const res = autoFix
        ? await fetchJson<any>(`${BASE}/lint/fix`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ wing_slug: selectedWing || undefined }),
          })
        : await fetchJson<any>(`${BASE}/lint${selectedWing ? `?wing=${encodeURIComponent(selectedWing)}` : ''}`)
      setLintReport(res?.report ?? res)
    } catch (err) {
      setLintReport({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setLintLoading(false)
    }
  }

  useEffect(() => {
    if (view === 'setup' && !setupInfo) {
      fetchJson<any>(`${BASE}/setup`)
        .then((res) => setSetupInfo(res))
        .catch(() => {})
    }
    if (view === 'agent' && !agentStatus) {
      void loadAgentStatus()
    }
    if (view === 'graph' && !graphData) {
      void loadGraph()
    }
  }, [view, setupInfo, graphData, agentStatus])

  useEffect(() => {
    if (view === 'palace' && selectedCardId) {
      void loadNote(selectedCardId)
    }
  }, [view, selectedCardId])

  useEffect(() => {
    if (view === 'graph' && selectedGraphNodeId) {
      void loadNote(selectedGraphNodeId)
    }
  }, [view, selectedGraphNodeId])

  const onWingSelect = (wing: string, jumpToPalace = false) => {
    setSelectedWing(wing)
    if (jumpToPalace) setView('palace')
    void loadAll(wing)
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
  const platformBreakdown: Array<{ host: string; label: string; memories_count: number; drawers_count: number; percent: number }> =
    Array.isArray(analytics?.platform_breakdown) ? analytics.platform_breakdown : []

  const availableHosts = [...new Set([
    ...platformBreakdown.map((p) => p.host),
    ...memories.map((m: any) => String(m.source_host || '')).filter(Boolean),
  ])]

  const filteredMemories = memories.filter((m: any) => {
    if (hostFilter && String(m.source_host || '').toLowerCase() !== hostFilter) return false
    if (!memSearch.trim()) return true
    const q = memSearch.toLowerCase()
    return (
      String(m.title || '').toLowerCase().includes(q) ||
      String(m.summary || '').toLowerCase().includes(q) ||
      String(m.source_host || '').toLowerCase().includes(q) ||
      (Array.isArray(m.keywords) && m.keywords.some((k: string) => k.toLowerCase().includes(q)))
    )
  })
  const activeCard = filteredMemories.find((m: any) => m.id === selectedCardId) || filteredMemories[0] || null
  const activeNoteDetail = activeCard ? noteCache[activeCard.id] : undefined

  const navigateInPalace = (targetOrId: string) => {
    const clean = targetOrId.trim().toLowerCase()
    const match = memories.find(
      (m: any) => String(m.id).toLowerCase() === clean || String(m.title).toLowerCase() === clean,
    )
    if (match) {
      setHostFilter('')
      setSelectedCardId(match.id)
      void loadNote(match.id)
    } else {
      setSelectedGraphNodeId(targetOrId)
      setView('graph')
      void loadGraph('', '')
      void loadNote(targetOrId)
    }
  }

  return h(
    'div',
    { className: 'mx-root', 'data-mx-surface': '' },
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
            ['graph', '星系图谱'],
            ['palace', `笔记与宫殿 (${memories.length})`],
            ['brief', 'L1 简报'],
            ['search', '检索 & Code Mode'],
            ['agent', '海马体设置'],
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
          'span',
          {
            className: 'mx-pill',
            style: {
              borderColor: 'rgba(52,211,153,0.4)',
              color: '#34d399',
              background: 'rgba(16,185,129,0.08)',
              cursor: 'pointer',
            },
            title: analytics?.auto_evolution?.last_run_at
              ? `最近自动进化：${String(analytics.auto_evolution.last_run_at)}`
              : '全自动后台提取、合并、晋升与归档中',
            onClick: () => setView('overview'),
          },
          '● 全自动进化中',
        ),
      ),
    ),

    error ? h('div', { className: 'mx-err' }, error) : null,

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
              analytics.auto_evolution
                ? h(
                    'div',
                    {
                      style: {
                        marginTop: 10,
                        paddingTop: 8,
                        borderTop: '1px solid rgba(127,127,127,0.16)',
                        fontSize: 11,
                        color: '#94a3b8',
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                      },
                    },
                    h(
                      'span',
                      null,
                      analytics.auto_evolution.last_run_at
                        ? `● 全自动巡检运行中 · 最近整理：${String(analytics.auto_evolution.last_run_at).slice(0, 19).replace('T', ' ')}`
                        : '● 全自动巡检运行中（空闲 60s 或每 5 轮自动整理归档）',
                    ),
                    analytics.auto_evolution.last_report
                      ? h(
                          'span',
                          null,
                          `自动归档 ${analytics.auto_evolution.last_report.auto_archived ?? 0} · 合并 ${analytics.auto_evolution.last_report.merged_duplicates ?? 0} · 替代 ${analytics.auto_evolution.last_report.superseded_conflicts ?? 0} · 跨项目晋升 ${analytics.auto_evolution.last_report.promoted_global ?? 0}`,
                        )
                      : null,
                  )
                : null,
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
                h('span', { className: 'mx-card-title' }, '来源 Agent 平台'),
                h('span', { className: 'mx-card-sub' }, `${platformBreakdown.length} 个宿主`),
              ),
              platformBreakdown.length === 0
                ? h('div', { className: 'mx-muted' }, '来自 DSH / Antigravity / Claude Code / Cursor 的记忆会自动标注来源平台。')
                : h(
                    'div',
                    { className: 'mx-dist-list' },
                    (() => {
                      const maxP = Math.max(1, ...platformBreakdown.map((p) => p.memories_count + p.drawers_count))
                      return platformBreakdown.slice(0, 6).map((p) => {
                        const pm = getPlatformMeta(p.host)
                        const tot = p.memories_count + p.drawers_count
                        return h(
                          'div',
                          {
                            className: 'mx-dist-row',
                            key: p.host,
                            onClick: () => {
                              setGraphHostFilter(p.host)
                              setView('graph')
                              void loadGraph(graphWingFilter, p.host)
                            },
                          },
                          h(
                            'div',
                            { className: 'mx-dist-top' },
                            h(PlatformBadge, { host: p.host }),
                            h('span', { className: 'mx-muted' }, `${p.memories_count} 卡 · ${p.drawers_count} 抽屉`),
                          ),
                          h(
                            'div',
                            { className: 'mx-bar-track' },
                            h('div', {
                              className: 'mx-bar-fill',
                              style: { width: `${Math.max(4, (tot / maxP) * 100)}%`, background: pm.color },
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
                    '当多个项目出现相似踩坑或新决策替代旧决策时，后台全自动引擎会自动建立跨项目隧道并同步 Vault。',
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

    // VIEW 1.5: Obsidian Galaxy Knowledge Graph
    view === 'graph'
      ? h(GalaxyGraphView, {
          graph: graphData,
          loading: graphLoading,
          wingFilter: graphWingFilter,
          hostFilter: graphHostFilter,
          wings,
          selectedNodeId: selectedGraphNodeId,
          noteCache,
          drawerCache,
          onWingFilterChange: (w: string) => {
            setGraphWingFilter(w)
            void loadGraph(w, graphHostFilter)
          },
          onHostFilterChange: (ho: string) => {
            setGraphHostFilter(ho)
            void loadGraph(graphWingFilter, ho)
          },
          onSelectNode: (id: string) => {
            setSelectedGraphNodeId(id)
            void loadNote(id)
          },
          onLoadDrawer,
          onOpenInPalace: (card: any) => {
            setSelectedWing(card.wing_slug || '')
            setHostFilter('')
            setSelectedCardId(card.id)
            setView('palace')
            void loadAll(card.wing_slug || '')
            void loadNote(card.id)
          },
          onRefresh: () => void loadGraph(),
        })
      : null,

    // VIEW 2: Master-Detail Obsidian Notes & Palace Explorer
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
              h(
                'select',
                {
                  className: 'mx-select',
                  value: hostFilter,
                  onChange: (e: any) => setHostFilter(e.target.value),
                },
                h('option', { value: '' }, '全部来源平台'),
                availableHosts.map((ho) => h('option', { key: ho, value: ho }, getPlatformMeta(ho).label)),
              ),
              h('input', {
                className: 'mx-input',
                placeholder: '筛选标题 / 关键词 / 平台...',
                value: memSearch,
                onChange: (e: any) => setMemSearch(e.target.value),
              }),
            ),
            h(
              'span',
              { className: 'mx-card-sub' },
              '支持 [[双链]] 与反向链接，全自动蒸馏归档并同步至 Obsidian Vault',
            ),
          ),

          h(
            'div',
            { className: 'mx-palace-grid' },
            h(
              'div',
              null,
              filteredMemories.length === 0
                ? h('div', { className: 'mx-bento-card mx-muted' }, '当前过滤条件下暂无记忆笔记。')
                : filteredMemories.map((m: any) => {
                    const meta = HALL_META[m.hall] || { label: m.hall, color: '#94a3b8' }
                    const isSel = activeCard?.id === m.id
                    return h(
                      'div',
                      {
                        key: m.id,
                        className: `mx-list-item ${isSel ? 'selected' : ''}`,
                        onClick: () => {
                          setSelectedCardId(m.id)
                          void loadNote(m.id)
                        },
                      },
                      h(
                        'div',
                        { className: 'mx-row', style: { justifyContent: 'space-between', marginBottom: 4 } },
                        h(
                          'div',
                          { className: 'mx-row', style: { gap: 5 } },
                          h(
                            'span',
                            { className: 'mx-hall-tag', style: { background: `${meta.color}22`, color: meta.color } },
                            meta.label,
                          ),
                          h(PlatformBadge, { host: m.source_host }),
                        ),
                        h('span', { className: 'mx-muted' }, `${m.room_slug} · 召回 ${m.recall_count}`),
                      ),
                      h('div', { style: { fontWeight: 600, marginBottom: 3 } }, m.title),
                      h('div', { className: 'mx-muted' }, String(m.summary || '').slice(0, 110)),
                    )
                  }),
            ),

            activeCard
              ? h(ObsidianNoteInspector, {
                  card: activeCard,
                  noteDetail: activeNoteDetail,
                  drawerCache,
                  onLoadDrawer,
                  onNavigateTarget: navigateInPalace,
                  onFocusInGraph: (cardId: string) => {
                    setGraphWingFilter('')
                    setGraphHostFilter('')
                    setSelectedGraphNodeId(cardId)
                    setView('graph')
                    void loadGraph('', '')
                    void loadNote(cardId)
                  },
                })
              : h('div', { className: 'mx-bento-card mx-muted' }, '左侧选择一张记忆笔记即可查看双链出链/反向链接、来源平台与 Obsidian 源码。'),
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

    // VIEW 5: Hippocampus Memory Agent Settings + Health Lint
    view === 'agent'
      ? (() => {
          const cfg = agentStatus?.config || {
            enabled: false,
            provider: '',
            model: '',
            dailyBudgetEnabled: false,
            dailyTokenBudget: 0,
            autoIngest: true,
          }
          const usage = agentStatus?.usage || { date: '', totalTokens: 0, callsCount: 0 }
          const budget = agentStatus?.budget || { unlimited: true, usedTokens: 0, limitTokens: 0 }
          const providers: any[] = Array.isArray(agentStatus?.providers) ? agentStatus.providers : []
          const parseRef = (ref: string) => {
            const idx = ref.indexOf('/')
            if (idx > 0) return { provider: ref.slice(0, idx).trim(), model: ref.slice(idx + 1).trim() }
            return { provider: cfg.provider || '', model: ref.trim() }
          }
          return h(
            'div',
            { className: 'mx-bento-mid' },
            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '海马体记忆智能体（DSH 模型副脑）'),
                h(
                  'span',
                  { className: 'mx-pill' },
                  agentStatus?.llmAvailable ? '宿主 LLM 已就绪' : '仅本地 Rust 规则模式',
                ),
              ),
              h(
                'div',
                { className: 'mx-card-sub', style: { marginBottom: 10 } },
                '启用后，MemoryX 将在后台空闲期复用你在 DSH 中配置的模型执行语义蒸馏、冲突裁决与 L1 简报重编；热路径召回仍 100% 本地毫秒级执行。未启用、失败或超预算时自动无缝回退纯 Rust 规则引擎。',
              ),
              h(
                'label',
                { className: 'mx-row', style: { gap: 8, marginBottom: 10, cursor: 'pointer' } },
                h('input', {
                  type: 'checkbox',
                  checked: Boolean(cfg.enabled),
                  disabled: agentSaving,
                  onChange: (e: any) => void saveAgentPatch({ enabled: Boolean(e.target.checked) }),
                }),
                h('span', null, '启用海马体记忆智能体'),
              ),
              h(
                'div',
                { style: { marginBottom: 10 } },
                h('div', { className: 'mx-card-sub', style: { marginBottom: 4 } }, '选择或输入模型（provider/model）：'),
                h(
                  'div',
                  { className: 'mx-row', style: { gap: 8 } },
                  providers.length > 0
                    ? h(
                        'select',
                        {
                          className: 'mx-select',
                          value: providers.some((p) => (p.models || []).some((m: any) => `${p.id}/${m.id}` === agentModelRef))
                            ? agentModelRef
                            : '',
                          onChange: (e: any) => {
                            const val = String(e.target.value)
                            if (!val) return
                            setAgentModelRef(val)
                            const { provider, model } = parseRef(val)
                            void saveAgentPatch({ provider, model })
                          },
                        },
                        h('option', { value: '' }, '-- 从 DSH 已配置模型中选择 --'),
                        providers.map((p) =>
                          h(
                            'optgroup',
                            { key: p.id, label: p.name || p.id },
                            (p.models || []).map((m: any) =>
                              h(
                                'option',
                                { key: `${p.id}/${m.id}`, value: `${p.id}/${m.id}` },
                                `${m.name || m.id} (${p.id}/${m.id})`,
                              ),
                            ),
                          ),
                        ),
                      )
                    : null,
                  h('input', {
                    className: 'mx-input',
                    style: { minWidth: 200 },
                    value: agentModelRef,
                    placeholder: 'provider/model',
                    onChange: (e: any) => setAgentModelRef(String(e.target.value)),
                  }),
                  h(
                    'button',
                    {
                      className: 'mx-btn secondary',
                      disabled: agentSaving,
                      onClick: () => {
                        const { provider, model } = parseRef(agentModelRef)
                        void saveAgentPatch({ provider, model })
                      },
                    },
                    '保存模型',
                  ),
                ),
              ),
              h(
                'div',
                {
                  style: {
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid rgba(148,163,184,0.2)',
                    marginBottom: 10,
                  },
                },
                h(
                  'label',
                  { className: 'mx-row', style: { gap: 8, marginBottom: 8, cursor: 'pointer' } },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(cfg.dailyBudgetEnabled),
                    disabled: agentSaving,
                    onChange: (e: any) =>
                      void saveAgentPatch({ dailyBudgetEnabled: Boolean(e.target.checked) }),
                  }),
                  h('span', null, '限制每日 Token 预算（关闭 = 无限制，适合免费或本地模型）'),
                ),
                h(
                  'div',
                  { className: 'mx-row', style: { gap: 6, flexWrap: 'wrap' } },
                  h('input', {
                    className: 'mx-input',
                    type: 'number',
                    min: 0,
                    style: { width: 130 },
                    value: agentBudgetInput,
                    disabled: !cfg.dailyBudgetEnabled || agentSaving,
                    onChange: (e: any) => setAgentBudgetInput(String(e.target.value)),
                  }),
                  h(
                    'button',
                    {
                      className: 'mx-btn secondary',
                      disabled: !cfg.dailyBudgetEnabled || agentSaving,
                      onClick: () =>
                        void saveAgentPatch({
                          dailyBudgetEnabled: true,
                          dailyTokenBudget: Math.max(0, Math.floor(Number(agentBudgetInput) || 0)),
                        }),
                    },
                    '保存上限',
                  ),
                  [
                    ['无限制', 0, false],
                    ['100K', 100000, true],
                    ['500K', 500000, true],
                    ['1M', 1000000, true],
                  ].map(([lbl, val, en]) =>
                    h(
                      'button',
                      {
                        key: String(lbl),
                        className: 'mx-btn secondary',
                        disabled: agentSaving,
                        onClick: () => {
                          setAgentBudgetInput(String(val))
                          void saveAgentPatch({ dailyBudgetEnabled: Boolean(en), dailyTokenBudget: Number(val) })
                        },
                      },
                      String(lbl),
                    ),
                  ),
                ),
                h(
                  'div',
                  { className: 'mx-card-sub', style: { marginTop: 8 } },
                  `今日已用：${Number(usage.totalTokens || 0).toLocaleString()} tokens（${usage.callsCount || 0} 次调用） · 当前策略：${
                    budget.unlimited
                      ? '无限制'
                      : `${Number(budget.limitTokens || 0).toLocaleString()} tokens/天`
                  }`,
                ),
              ),
              h(
                'div',
                { className: 'mx-row', style: { gap: 8 } },
                h(
                  'button',
                  { className: 'mx-btn', disabled: agentSaving, onClick: () => void runAgentSleepNow() },
                  agentSaving ? '处理中...' : '立即执行一次睡眠整理',
                ),
                h(
                  'button',
                  { className: 'mx-btn secondary', onClick: () => void loadAgentStatus() },
                  '刷新模型目录',
                ),
              ),
              agentRunOut ? h('pre', { className: 'mx-pre', style: { marginTop: 10 } }, agentRunOut) : null,
            ),
            h(
              'div',
              { className: 'mx-bento-card' },
              h(
                'div',
                { className: 'mx-card-head' },
                h('span', { className: 'mx-card-title' }, '大脑健康体检（OKF v0.3 Lint）'),
              ),
              h(
                'div',
                { className: 'mx-card-sub', style: { marginBottom: 10 } },
                '检查并自愈 superseded_by 断链/环路/多跳链、悬空 Tunnel、L1 简报超预算、过期低活卡片以及 Vault 幽灵文件（平时会随后台自进化自动运行）。',
              ),
              h(
                'div',
                { className: 'mx-row', style: { gap: 8, marginBottom: 10 } },
                h(
                  'button',
                  { className: 'mx-btn secondary', disabled: lintLoading, onClick: () => void runLintAudit(false) },
                  lintLoading ? '检查中...' : '只读体检',
                ),
                h(
                  'button',
                  { className: 'mx-btn', disabled: lintLoading, onClick: () => void runLintAudit(true) },
                  lintLoading ? '修复中...' : '体检并自动修复',
                ),
              ),
              lintReport
                ? h('pre', { className: 'mx-pre' }, JSON.stringify(lintReport, null, 2))
                : h('div', { className: 'mx-card-sub' }, '点击上方按钮查看当前记忆库健康度报告。'),
            ),
          )
        })()
      : null,

    // VIEW 6: Multi-Host MCP Setup
    view === 'setup'
      ? h(
          'div',
          { className: 'mx-bento-mid' },
          [
            ['Antigravity MCP (~/.gemini/config/mcp_config.json)', 'antigravity', setupInfo?.antigravity || '加载中...'],
            ['Antigravity 自动写入与注入 (~/.gemini/config/hooks.json)', 'antigravity-hooks', setupInfo?.antigravity_hooks || '加载中...'],
            ['Claude Code MCP (CLI 一步接入)', 'claude', setupInfo?.claude_code || '加载中...'],
            ['Claude Code 自动写入与压缩保护 (~/.claude/settings.json)', 'claude-hooks', setupInfo?.claude_code_hooks || '加载中...'],
            ['Cursor MCP (~/.cursor/mcp.json)', 'cursor', setupInfo?.cursor || '加载中...'],
            ['Cursor 自动写入 Hook (~/.cursor/hooks.json)', 'cursor-hooks', setupInfo?.cursor_hooks || '加载中...'],
            ['Obsidian Vault 双向链接 Markdown 仓库（可直接用 Obsidian 打开）', 'vault', setupInfo?.vault_dir || '~/.memoryx/vault'],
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
