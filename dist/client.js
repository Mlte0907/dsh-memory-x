// dsh-memory-x embedded DSH client UI (sidebar + conversation top tab)
;(function () {
  if (typeof window === 'undefined' || !window.__ModuleLoader__) return
  window.__ModuleLoader__.load({
    id: 'dsh-memory-x',
    factory: function (require) {
      var module = { exports: {} }
      var exports = module.exports
      Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.ts
var client_exports = {};
__export(client_exports, {
  NS: () => NS,
  PANEL_ID: () => PANEL_ID,
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var NS = "memoryX";
var PANEL_ID = "memoryx";
var inject = ["slots", "locale", "sessions"];
var BASE = "/api/memoryx";
var h = import_react.default.createElement;
var useState = import_react.default.useState;
var useEffect = import_react.default.useEffect;
var useCallback = import_react.default.useCallback;
var zh = {
  panel: "MemoryX",
  tab: "\u8BB0\u5FC6\u4E2D\u67A2"
};
var en = {
  panel: "MemoryX",
  tab: "MemoryX"
};
var HALL_META = {
  pitfalls: { label: "\u8E29\u5751\u6863\u6848", color: "#f87171" },
  golden_cases: { label: "\u4F18\u79C0\u6848\u4F8B", color: "#34d399" },
  decisions: { label: "\u6838\u5FC3\u51B3\u7B56", color: "#60a5fa" },
  atlas: { label: "\u9879\u76EE\u5168\u666F", color: "#fbbf24" },
  profile: { label: "\u504F\u597D\u89C4\u8303", color: "#a78bfa" },
  episodes: { label: "\u4F1A\u8BDD\u7247\u6BB5", color: "#94a3b8" }
};
var PLATFORM_META = {
  dsh: { label: "DSH", color: "#38bdf8" },
  antigravity: { label: "Antigravity", color: "#c084fc" },
  "claude-code": { label: "Claude Code", color: "#fb923c" },
  cursor: { label: "Cursor", color: "#34d399" },
  codex: { label: "Codex", color: "#a3e635" },
  "memoryx-evolve": { label: "\u81EA\u8FDB\u5316", color: "#fbbf24" },
  "memoryx-agent": { label: "\u6D77\u9A6C\u4F53", color: "#f472b6" },
  "memoryx-ingest": { label: "\u51B7\u542F\u52A8\u7F16\u8BD1", color: "#2dd4bf" },
  "code-mode": { label: "Code Mode", color: "#22d3ee" },
  cli: { label: "CLI", color: "#94a3b8" },
  mcp: { label: "MCP", color: "#818cf8" }
};
function getPlatformMeta(host) {
  const key = String(host || "memoryx").toLowerCase();
  return PLATFORM_META[key] || { label: key || "MemoryX", color: "#94a3b8" };
}
var WING_COLORS = ["#8b5cf6", "#34d399", "#60a5fa", "#fbbf24", "#f472b6", "#22d3ee"];
var PANEL_CSS = `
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
`;
function resolveCurrentCwd(ctx) {
  const byId = ctx.get?.("sessions")?.list?.getSnapshot?.()?.byId;
  if (!byId) return void 0;
  const rows = Object.values(byId).filter((s) => typeof s.cwd === "string" && s.cwd.length > 0);
  if (rows.length === 0) return void 0;
  const running = rows.filter((s) => s.running === true);
  const pool = running.length > 0 ? running : rows;
  pool.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  return pool[0]?.cwd;
}
function injectStyles() {
  if (typeof document === "undefined") return () => {
  };
  const tagId = "dsh-memory-x/panel.css";
  document.querySelector(`style[data-plugin-css="${tagId}"]`)?.remove();
  const style = document.createElement("style");
  style.dataset.plugin = "dsh-memory-x";
  style.dataset.pluginCss = tagId;
  style.textContent = PANEL_CSS;
  document.head.appendChild(style);
  return () => style.remove();
}
function MemoryXIcon() {
  return h(
    "svg",
    {
      width: 18,
      height: 18,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round"
    },
    h("path", { d: "M9.5 3a3.5 3.5 0 0 0-3.4 4.3A3.5 3.5 0 0 0 4 10.5a3.5 3.5 0 0 0 1.4 2.8A3.5 3.5 0 0 0 7.5 20H11V3H9.5z" }),
    h("path", { d: "M14.5 3a3.5 3.5 0 0 1 3.4 4.3A3.5 3.5 0 0 1 20 10.5a3.5 3.5 0 0 1-1.4 2.8A3.5 3.5 0 0 1 16.5 20H13V3h1.5z" })
  );
}
async function fetchJson(url, init) {
  const res = await fetch(url, {
    ...init,
    headers: {
      "cache-control": "no-store",
      ...init?.body ? { "content-type": "application/json" } : {},
      ...init?.headers ?? {}
    }
  });
  const text = await res.text();
  let data = null;
  if (text.trim().length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const fallbackMsg = text.trim() || res.statusText || `HTTP ${res.status}`;
    throw new Error(data?.error || `HTTP ${res.status}: ${fallbackMsg}`);
  }
  if (data === null) {
    throw new Error(`Invalid JSON response from ${url}`);
  }
  return data;
}
function formatCompact(n) {
  const v = Number(n || 0);
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return String(v);
}
function DonutChart(props) {
  const size = 132;
  const stroke = 17;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = props.segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  let offset = 0;
  const arcs = total <= 0 ? [] : props.segments.filter((s) => s.value > 0).map((s) => {
    const len = s.value / total * c;
    const seg = { ...s, len, offset };
    offset += len;
    return seg;
  });
  return h(
    "svg",
    { width: size, height: size, viewBox: `0 0 ${size} ${size}`, style: { flexShrink: 0 } },
    h("circle", {
      cx: size / 2,
      cy: size / 2,
      r,
      fill: "none",
      stroke: "rgba(127,127,127,0.16)",
      strokeWidth: stroke
    }),
    arcs.map(
      (a) => h("circle", {
        key: a.label,
        cx: size / 2,
        cy: size / 2,
        r,
        fill: "none",
        stroke: a.color,
        strokeWidth: stroke,
        strokeDasharray: `${Math.max(1, a.len - 1.5)} ${c}`,
        strokeDashoffset: -a.offset,
        transform: `rotate(-90 ${size / 2} ${size / 2})`
      })
    ),
    h(
      "text",
      {
        x: size / 2,
        y: size / 2 - 2,
        textAnchor: "middle",
        fill: "var(--dsw-alias-label-primary, #f3f4f6)",
        fontSize: 18,
        fontWeight: 700
      },
      props.centerValue
    ),
    h(
      "text",
      {
        x: size / 2,
        y: size / 2 + 14,
        textAnchor: "middle",
        fill: "var(--dsw-alias-label-secondary, #9ca3af)",
        fontSize: 10
      },
      props.centerLabel
    )
  );
}
function BarChart7d(props) {
  const w = 310;
  const ht = 152;
  const padL = 36;
  const padR = 8;
  const padT = 12;
  const padB = 22;
  const innerW = w - padL - padR;
  const innerH = ht - padT - padB;
  const vals = props.days.map((d) => props.metric === "tokens" ? d.tokens_saved : d.new_memories);
  const maxVal = Math.max(1, ...vals);
  const step = innerW / Math.max(1, props.days.length);
  const barW = Math.min(20, step * 0.56);
  return h(
    "svg",
    { viewBox: `0 0 ${w} ${ht}`, style: { width: "100%", height: "156px" } },
    [0, 0.5, 1].map((ratio) => {
      const y = padT + innerH * (1 - ratio);
      const label = ratio === 0 ? "0" : formatCompact(Math.round(maxVal * ratio));
      return h(
        "g",
        { key: String(ratio) },
        h("line", {
          x1: padL,
          y1: y,
          x2: w - padR,
          y2: y,
          stroke: "rgba(127,127,127,0.16)",
          strokeDasharray: ratio === 0 ? void 0 : "3 3"
        }),
        h(
          "text",
          {
            x: padL - 5,
            y: y + 3,
            textAnchor: "end",
            fill: "var(--dsw-alias-label-secondary, #9ca3af)",
            fontSize: 9
          },
          label
        )
      );
    }),
    props.days.map((d, i) => {
      const v = vals[i] ?? 0;
      const bh = v > 0 ? Math.max(3, v / maxVal * innerH) : 0;
      const x = padL + i * step + (step - barW) / 2;
      const y = padT + innerH - bh;
      const showTick = i === 0 || i === 3 || i === props.days.length - 1;
      return h(
        "g",
        { key: d.date },
        bh > 0 ? h("rect", {
          x,
          y,
          width: barW,
          height: bh,
          rx: 3,
          fill: props.metric === "tokens" ? "#3b82f6" : "#34d399"
        }) : null,
        showTick ? h(
          "text",
          {
            x: x + barW / 2,
            y: ht - 6,
            textAnchor: "middle",
            fill: "var(--dsw-alias-label-secondary, #9ca3af)",
            fontSize: 9
          },
          d.date.slice(5)
        ) : null
      );
    })
  );
}
function Heatmap42d(props) {
  const cell = 17;
  const gap = 4;
  const cols = 7;
  const rows = 6;
  const vals = props.days.map(
    (d) => props.metric === "tokens" ? d.tokens_saved : d.new_memories + d.new_drawers
  );
  const maxVal = Math.max(1, ...vals);
  const colorFor = (v) => {
    if (v <= 0) return "rgba(127,127,127,0.16)";
    const r = v / maxVal;
    if (r < 0.25) return "#1e3a8a";
    if (r < 0.55) return "#1d4ed8";
    if (r < 0.8) return "#2563eb";
    return "#60a5fa";
  };
  return h(
    "div",
    null,
    h(
      "svg",
      {
        viewBox: `0 0 ${cols * (cell + gap)} ${rows * (cell + gap)}`,
        style: { width: "100%", maxWidth: "215px", height: "auto", display: "block", margin: "4px auto 8px" }
      },
      props.days.slice(0, 42).map((d, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const v = vals[idx] ?? 0;
        return h("rect", {
          key: d.date,
          x: col * (cell + gap),
          y: row * (cell + gap),
          width: cell,
          height: cell,
          rx: 4,
          fill: colorFor(v)
        });
      })
    ),
    h(
      "div",
      { className: "mx-row", style: { justifyContent: "flex-end", gap: 4 } },
      h("span", { className: "mx-card-sub" }, "\u5C11"),
      ["rgba(127,127,127,0.16)", "#1e3a8a", "#1d4ed8", "#2563eb", "#60a5fa"].map(
        (c) => h("span", {
          key: c,
          style: { width: 10, height: 10, borderRadius: 2, background: c, display: "inline-block" }
        })
      ),
      h("span", { className: "mx-card-sub" }, "\u591A")
    )
  );
}
function PlatformBadge(props) {
  const pm = getPlatformMeta(props.host);
  return h(
    "span",
    {
      className: "mx-host-badge",
      style: {
        borderColor: `${pm.color}55`,
        color: pm.color,
        background: `${pm.color}16`
      }
    },
    h("span", { style: { width: 5, height: 5, borderRadius: "50%", background: pm.color } }),
    pm.label
  );
}
function renderWikilinkText(text, onNavigate) {
  if (!text) return null;
  const parts = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let lastIdx = 0;
  let match;
  let keyIdx = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const raw = match[1];
    const [targetRaw, aliasRaw] = raw.split("|");
    const target = (targetRaw || "").trim();
    const display = (aliasRaw || targetRaw || "").trim();
    parts.push(
      h(
        "span",
        {
          key: `wl-${keyIdx++}`,
          className: "mx-wikilink",
          title: `\u8DF3\u8F6C\u5230\u5173\u8054\u7B14\u8BB0: ${target}`,
          onClick: (e) => {
            e.stopPropagation();
            onNavigate(target);
          }
        },
        `[[${display}]]`
      )
    );
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}
function ObsidianNoteInspector(props) {
  const [showMarkdown, setShowMarkdown] = useState(false);
  const card = props.noteDetail?.card || props.card;
  if (!card) return null;
  const hallMeta = HALL_META[card.hall] || { label: card.hall, color: "#94a3b8" };
  const outgoing = Array.isArray(props.noteDetail?.outgoing_links) ? props.noteDetail.outgoing_links : [];
  const backlinks = Array.isArray(props.noteDetail?.backlinks) ? props.noteDetail.backlinks : [];
  const drawer = props.noteDetail?.drawer || (card.drawer_id ? props.drawerCache[card.drawer_id] : null);
  return h(
    "div",
    { className: "mx-bento-card", style: { height: "100%", overflowY: "auto", maxHeight: 620 } },
    h(
      "div",
      { className: "mx-card-head", style: { alignItems: "flex-start", flexWrap: "wrap" } },
      h(
        "div",
        { style: { minWidth: 0, flex: 1 } },
        h(
          "div",
          { className: "mx-row", style: { marginBottom: 6, gap: 6 } },
          h(
            "span",
            { className: "mx-hall-tag", style: { background: `${hallMeta.color}22`, color: hallMeta.color } },
            hallMeta.label
          ),
          h(PlatformBadge, { host: card.source_host }),
          h("span", { className: "mx-pill" }, `${card.wing_slug} / ${card.room_slug}`)
        ),
        h("div", { style: { fontSize: 15, fontWeight: 700, lineHeight: 1.35 } }, card.title),
        h(
          "div",
          { className: "mx-card-sub", style: { marginTop: 3 } },
          `${card.id} \xB7 \u5F3A\u5EA6=${Number(card.strength ?? 1).toFixed(2)} \xB7 \u53EC\u56DE=${card.recall_count ?? 0} \xB7 ${card.status ?? "active"}`
        )
      ),
      h(
        "div",
        { className: "mx-row", style: { gap: 6 } },
        props.onFocusInGraph ? h(
          "button",
          { className: "mx-btn secondary", onClick: () => props.onFocusInGraph(card.id) },
          "\u661F\u7CFB\u5B9A\u4F4D"
        ) : null,
        props.onOpenInPalace ? h(
          "button",
          { className: "mx-btn secondary", onClick: () => props.onOpenInPalace(card) },
          "\u5728\u5BAB\u6BBF\u6253\u5F00"
        ) : null,
        props.noteDetail?.markdown ? h(
          "button",
          { className: "mx-btn secondary", onClick: () => setShowMarkdown(!showMarkdown) },
          showMarkdown ? "\u6E32\u67D3\u89C6\u56FE" : "Obsidian \u6E90\u7801"
        ) : null
      )
    ),
    showMarkdown && props.noteDetail?.markdown ? h("pre", { className: "mx-pre" }, props.noteDetail.markdown) : h(
      "div",
      null,
      h("div", { style: { marginBottom: 10, fontSize: 13 } }, renderWikilinkText(String(card.summary || ""), props.onNavigateTarget)),
      card.body && card.body !== card.summary ? h("div", { className: "mx-pre", style: { marginBottom: 10, fontFamily: "inherit", whiteSpace: "pre-wrap" } }, renderWikilinkText(String(card.body), props.onNavigateTarget)) : null,
      card.cause ? h("div", { style: { marginBottom: 6, fontSize: 12 } }, h("strong", null, "\u6839\u56E0\uFF1A"), card.cause) : null,
      card.outcome ? h("div", { style: { marginBottom: 6, fontSize: 12 } }, h("strong", null, "\u7ED3\u679C\uFF1A"), card.outcome) : null,
      card.prevention ? h("div", { style: { marginBottom: 8, fontSize: 12 } }, h("strong", null, "\u907F\u5751\u89C4\u5219\uFF1A"), renderWikilinkText(String(card.prevention), props.onNavigateTarget)) : null,
      Array.isArray(card.keywords) && card.keywords.length > 0 ? h(
        "div",
        { className: "mx-row", style: { marginBottom: 10 } },
        card.keywords.map((k) => h("span", { className: "mx-pill", key: k }, `#${k}`))
      ) : null,
      outgoing.length > 0 || backlinks.length > 0 ? h(
        "div",
        { style: { borderTop: "1px solid rgba(127,127,127,0.2)", paddingTop: 10, marginTop: 8, display: "grid", gap: 10 } },
        outgoing.length > 0 ? h(
          "div",
          null,
          h("div", { className: "mx-card-sub", style: { marginBottom: 5, fontWeight: 600 } }, `\u51FA\u94FE Outgoing Links (${outgoing.length})`),
          h(
            "div",
            { style: { display: "grid", gap: 5 } },
            outgoing.map(
              (r) => h(
                "div",
                {
                  key: `out-${r.id}-${r.relation}`,
                  className: "mx-link-chip",
                  onClick: () => props.onNavigateTarget(r.id)
                },
                h(
                  "div",
                  { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
                  h("span", { style: { color: "#a78bfa", marginRight: 6 } }, `\u2192 ${r.relation}`),
                  r.title
                ),
                h(PlatformBadge, { host: r.source_host })
              )
            )
          )
        ) : null,
        backlinks.length > 0 ? h(
          "div",
          null,
          h("div", { className: "mx-card-sub", style: { marginBottom: 5, fontWeight: 600 } }, `\u53CD\u5411\u94FE\u63A5 Backlinks (${backlinks.length})`),
          h(
            "div",
            { style: { display: "grid", gap: 5 } },
            backlinks.map(
              (r) => h(
                "div",
                {
                  key: `in-${r.id}-${r.relation}`,
                  className: "mx-link-chip",
                  onClick: () => props.onNavigateTarget(r.id)
                },
                h(
                  "div",
                  { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
                  h("span", { style: { color: "#34d399", marginRight: 6 } }, `\u2190 ${r.relation}`),
                  r.title
                ),
                h(PlatformBadge, { host: r.source_host })
              )
            )
          )
        ) : null
      ) : null,
      card.drawer_id ? h(
        "div",
        { style: { borderTop: "1px solid rgba(127,127,127,0.2)", paddingTop: 10, marginTop: 10 } },
        h(
          "div",
          { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 6 } },
          h("span", { className: "mx-muted" }, `L3 \u539F\u6587\u8BC1\u636E\u62BD\u5C49: ${card.drawer_id}`),
          !drawer ? h(
            "button",
            {
              className: "mx-btn secondary",
              onClick: () => void props.onLoadDrawer(card.drawer_id)
            },
            "\u5C55\u5F00\u539F\u6587\u8BC1\u636E"
          ) : null
        ),
        drawer ? h("pre", { className: "mx-pre" }, drawer.content) : null
      ) : null
    )
  );
}
function hashStr(s) {
  let h2 = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h2 ^= s.charCodeAt(i);
    h2 = Math.imul(h2, 16777619);
  }
  return Math.abs(h2);
}
function computeGalaxyLayout(nodes, edges) {
  const W = 800;
  const H = 520;
  const cx = W / 2;
  const cy = H / 2;
  const pos = {};
  const wingList = [...new Set(nodes.map((n) => String(n.wing_slug || "global")))];
  for (let i = 0; i < nodes.length; i += 1) {
    const n = nodes[i];
    const wIdx = Math.max(0, wingList.indexOf(String(n.wing_slug || "global")));
    const wingAngle = wIdx / Math.max(1, wingList.length) * Math.PI * 2;
    const seed = hashStr(String(n.id || i));
    const localAngle = seed % 360 * Math.PI / 180;
    const clusterR = wingList.length <= 1 ? 0 : 115;
    const spread = 55 + seed % 85;
    pos[n.id] = {
      x: cx + Math.cos(wingAngle) * clusterR + Math.cos(localAngle) * spread,
      y: cy + Math.sin(wingAngle) * (clusterR * 0.72) + Math.sin(localAngle) * (spread * 0.72),
      vx: 0,
      vy: 0
    };
  }
  for (let iter = 0; iter < 38; iter += 1) {
    const damp = 0.82 - iter * 8e-3;
    for (let i = 0; i < nodes.length; i += 1) {
      const a = pos[nodes[i].id];
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = pos[nodes[j].id];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        const d2 = dx * dx + dy * dy + 64;
        const d = Math.sqrt(d2);
        const f = 2100 / d2;
        dx = dx / d * f;
        dy = dy / d * f;
        a.vx += dx;
        a.vy += dy;
        b.vx -= dx;
        b.vy -= dy;
      }
      a.vx += (cx - a.x) * 0.015;
      a.vy += (cy - a.y) * 0.015;
    }
    for (const e of edges) {
      const a = pos[e.source];
      const b = pos[e.target];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const w = Number(e.weight ?? 0.6);
      const targetLen = w >= 0.9 ? 76 : 108;
      const f = (dist - targetLen) * 0.045 * w;
      const fx = dx / dist * f;
      const fy = dy / dist * f;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }
    for (const n of nodes) {
      const p = pos[n.id];
      p.x = Math.max(44, Math.min(W - 44, p.x + p.vx * 0.65));
      p.y = Math.max(42, Math.min(H - 42, p.y + p.vy * 0.65));
      p.vx *= damp;
      p.vy *= damp;
    }
  }
  const out = {};
  for (const n of nodes) {
    out[n.id] = { x: pos[n.id].x, y: pos[n.id].y };
  }
  return out;
}
var STARFIELD = Array.from({ length: 34 }, (_, idx) => ({
  x: (idx * 197 + 43) % 780 + 10,
  y: (idx * 313 + 71) % 500 + 10,
  r: idx % 5 === 0 ? 1.4 : 0.85,
  op: 0.16 + idx * 17 % 25 / 100
}));
function GalaxyGraphView(props) {
  const [colorBy, setColorBy] = useState("hall");
  const [hoverId, setHoverId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState(null);
  const nodes = Array.isArray(props.graph?.nodes) ? props.graph.nodes : [];
  const edges = Array.isArray(props.graph?.edges) ? props.graph.edges : [];
  const platforms = Array.isArray(props.graph?.platforms) ? props.graph.platforms : [];
  const layout = computeGalaxyLayout(nodes, edges);
  const activeId = props.selectedNodeId || nodes[0]?.id || "";
  const focusId = hoverId || activeId;
  const neighborSet = /* @__PURE__ */ new Set();
  if (focusId) {
    neighborSet.add(focusId);
    for (const e of edges) {
      if (e.source === focusId) neighborSet.add(e.target);
      if (e.target === focusId) neighborSet.add(e.source);
    }
  }
  const q = searchTerm.trim().toLowerCase();
  const activeNode = nodes.find((n) => n.id === activeId) || null;
  const activeDetail = activeNode ? props.noteCache[activeNode.id] : void 0;
  const navigateTarget = (targetOrId) => {
    const clean = targetOrId.trim().toLowerCase();
    const match = nodes.find(
      (n) => String(n.id).toLowerCase() === clean || String(n.title).toLowerCase() === clean
    );
    if (match) {
      props.onSelectNode(match.id);
    } else if (targetOrId.startsWith("mem_")) {
      props.onSelectNode(targetOrId);
    }
  };
  const colorOf = (n) => colorBy === "platform" ? getPlatformMeta(n.source_host).color : HALL_META[n.hall]?.color ?? "#94a3b8";
  const legendItems = colorBy === "platform" ? Object.entries(PLATFORM_META).slice(0, 6).map(([k, v]) => [k, v.label, v.color]) : Object.entries(HALL_META).map(([k, v]) => [k, v.label, v.color]);
  return h(
    "div",
    null,
    h(
      "div",
      { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 12 } },
      h(
        "div",
        { className: "mx-row" },
        h(
          "select",
          {
            className: "mx-select",
            value: props.wingFilter,
            onChange: (e) => props.onWingFilterChange(e.target.value)
          },
          h("option", { value: "" }, "\u5168\u90E8\u661F\u57DF (All Wings)"),
          props.wings.map((w) => h("option", { key: w.slug, value: w.slug }, `${w.name} (${w.slug})`))
        ),
        h(
          "select",
          {
            className: "mx-select",
            value: props.hostFilter,
            onChange: (e) => props.onHostFilterChange(e.target.value)
          },
          h("option", { value: "" }, "\u5168\u90E8 Agent \u5E73\u53F0"),
          platforms.map((p) => h("option", { key: p, value: p }, getPlatformMeta(p).label))
        ),
        h(
          "div",
          { className: "mx-seg" },
          [
            ["hall", "\u6309\u5C55\u5385\u7740\u8272"],
            ["platform", "\u6309 Agent \u5E73\u53F0\u7740\u8272"]
          ].map(
            ([id, lbl]) => h(
              "button",
              {
                key: id,
                className: `mx-seg-btn ${colorBy === id ? "active" : ""}`,
                onClick: () => setColorBy(id)
              },
              lbl
            )
          )
        ),
        h("input", {
          className: "mx-input",
          placeholder: "\u9AD8\u4EAE\u6052\u661F\u8282\u70B9...",
          value: searchTerm,
          onChange: (e) => setSearchTerm(e.target.value)
        })
      ),
      h(
        "div",
        { className: "mx-row", style: { gap: 6 } },
        h("span", { className: "mx-pill" }, `${nodes.length} \u6052\u661F \xB7 ${edges.length} \u5F15\u529B\u7EBF`),
        h("button", { className: "mx-btn secondary", onClick: () => setZoom((z) => Math.min(2.6, z + 0.25)) }, "+"),
        h("button", { className: "mx-btn secondary", onClick: () => setZoom((z) => Math.max(0.5, z - 0.25)) }, "-"),
        h(
          "button",
          {
            className: "mx-btn secondary",
            onClick: () => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }
          },
          "\u91CD\u7F6E\u89C6\u89D2"
        ),
        h("button", { className: "mx-btn secondary", disabled: props.loading, onClick: props.onRefresh }, "\u540C\u6B65\u661F\u56FE")
      )
    ),
    nodes.length === 0 ? h("div", { className: "mx-bento-card mx-muted" }, "\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BB0\u5FC6\u6052\u661F\uFF0C\u5207\u6362\u5230\u300C\u5168\u90E8\u661F\u57DF\u300D\u6216\u5728\u5BF9\u8BDD\u4E2D\u4EA7\u751F\u65B0\u8BB0\u5FC6\u540E\u5C06\u81EA\u52A8\u751F\u6210\u661F\u7CFB\u56FE\u8C31\u3002") : h(
      "div",
      { className: "mx-galaxy-wrap" },
      h(
        "div",
        {
          className: "mx-galaxy-canvas",
          onMouseDown: (e) => setDragStart({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }),
          onMouseMove: (e) => {
            if (!dragStart) return;
            setPan({ x: dragStart.px + (e.clientX - dragStart.x), y: dragStart.py + (e.clientY - dragStart.y) });
          },
          onMouseUp: () => setDragStart(null),
          onMouseLeave: () => setDragStart(null),
          onWheel: (e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.12 : -0.12;
            setZoom((z) => Math.max(0.5, Math.min(2.6, Number((z + delta).toFixed(2)))));
          }
        },
        h(
          "svg",
          { viewBox: "0 0 800 520", style: { width: "100%", height: "100%", display: "block", cursor: dragStart ? "grabbing" : "grab" } },
          h(
            "defs",
            null,
            h(
              "filter",
              { id: "mx-glow", x: "-40%", y: "-40%", width: "180%", height: "180%" },
              h("feGaussianBlur", { stdDeviation: 3, result: "blur" }),
              h("feMerge", null, h("feMergeNode", { in: "blur" }), h("feMergeNode", { in: "SourceGraphic" }))
            )
          ),
          STARFIELD.map(
            (s, idx) => h("circle", { key: `sf-${idx}`, cx: s.x, cy: s.y, r: s.r, fill: "#cbd5e1", opacity: s.op })
          ),
          h(
            "g",
            {
              transform: `translate(${400 + pan.x}, ${260 + pan.y}) scale(${zoom}) translate(-400, -260)`
            },
            edges.map((e, idx) => {
              const p1 = layout[e.source];
              const p2 = layout[e.target];
              if (!p1 || !p2) return null;
              const isConnected = focusId && (e.source === focusId || e.target === focusId);
              const stroke = e.relation === "supersedes" ? "#fbbf24" : e.relation === "similar_pitfall" || e.relation === "reusable_pattern" ? "#38bdf8" : e.relation === "related" ? "#a78bfa" : "#64748b";
              const opacity = hoverId ? isConnected ? 0.92 : 0.1 : isConnected ? 0.85 : e.weight >= 0.9 ? 0.48 : 0.22;
              return h("line", {
                key: `ed-${idx}`,
                x1: p1.x,
                y1: p1.y,
                x2: p2.x,
                y2: p2.y,
                stroke,
                strokeWidth: isConnected ? 1.9 : e.weight >= 0.9 ? 1.2 : 0.8,
                strokeDasharray: e.relation === "supersedes" || e.weight < 0.6 ? "3 3" : void 0,
                opacity
              });
            }),
            nodes.map((n) => {
              const p = layout[n.id];
              if (!p) return null;
              const col = colorOf(n);
              const isSel = n.id === activeId;
              const isHover = n.id === hoverId;
              const isMatch = q ? String(n.title || "").toLowerCase().includes(q) : true;
              const inNeighborhood = !hoverId || neighborSet.has(n.id);
              const op = !isMatch ? 0.16 : inNeighborhood ? 1 : 0.24;
              const hubBoost = Number(n.hub_score ?? 0) * 4.2;
              const radius = Math.min(16, 5 + Math.sqrt((n.degree ?? 0) + 1) * 1.5 + Number(n.importance ?? 0.7) * 2 + hubBoost);
              const isHub = Number(n.hub_score ?? 0) >= 0.75;
              const showLabel = isSel || isHover || isHub || q && isMatch || (n.degree ?? 0) >= 2 || nodes.length <= 16;
              return h(
                "g",
                {
                  key: n.id,
                  transform: `translate(${p.x}, ${p.y})`,
                  style: { cursor: "pointer", opacity: op },
                  onMouseEnter: () => setHoverId(n.id),
                  onMouseLeave: () => setHoverId(""),
                  onClick: (ev) => {
                    ev.stopPropagation();
                    props.onSelectNode(n.id);
                  }
                },
                isSel || isHover || isHub ? h("circle", { r: radius + (isHub ? 7 : 6), fill: col, opacity: isSel || isHover ? 0.24 : 0.12, filter: "url(#mx-glow)" }) : null,
                h("circle", {
                  r: radius,
                  fill: col,
                  stroke: isSel ? "#ffffff" : "rgba(15,23,42,0.85)",
                  strokeWidth: isSel ? 2.2 : 1.2
                }),
                showLabel ? h(
                  "text",
                  {
                    y: radius + 12,
                    textAnchor: "middle",
                    fontSize: isSel || isHover ? 11 : 9.5,
                    fontWeight: isSel ? 700 : 500,
                    fill: isSel ? "#f8fafc" : "#cbd5e1",
                    style: { pointerEvents: "none", textShadow: "0 1px 3px #020617" }
                  },
                  String(n.title || "").slice(0, 22)
                ) : null
              );
            })
          )
        ),
        h(
          "div",
          {
            style: {
              position: "absolute",
              left: 10,
              bottom: 10,
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              padding: "5px 8px",
              borderRadius: 8,
              background: "rgba(2,6,23,0.72)",
              border: "1px solid rgba(148,163,184,0.2)",
              pointerEvents: "none"
            }
          },
          legendItems.map(
            ([k, lbl, col]) => h(
              "span",
              { key: String(k), style: { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10, color: "#cbd5e1" } },
              h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: String(col) } }),
              String(lbl)
            )
          )
        )
      ),
      activeNode ? h(ObsidianNoteInspector, {
        card: activeNode,
        noteDetail: activeDetail,
        drawerCache: props.drawerCache,
        onLoadDrawer: props.onLoadDrawer,
        onNavigateTarget: navigateTarget,
        onOpenInPalace: props.onOpenInPalace
      }) : h("div", { className: "mx-bento-card mx-muted" }, "\u70B9\u51FB\u661F\u56FE\u4E2D\u7684\u4EFB\u610F\u6052\u661F\u5373\u53EF\u9884\u89C8\u53CC\u94FE\u7B14\u8BB0\u4E0E\u6765\u6E90\u5E73\u53F0\u3002")
    )
  );
}
function MemoryXPanel(props) {
  const [view, setView] = useState("overview");
  const [agentStatus, setAgentStatus] = useState(null);
  const [agentSaving, setAgentSaving] = useState(false);
  const [agentRunOut, setAgentRunOut] = useState("");
  const [agentModelRef, setAgentModelRef] = useState("");
  const [agentBudgetInput, setAgentBudgetInput] = useState("0");
  const [lintReport, setLintReport] = useState(null);
  const [lintLoading, setLintLoading] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [version, setVersion] = useState("");
  const [selectedWing, setSelectedWing] = useState("");
  const [brief, setBrief] = useState(null);
  const [memories, setMemories] = useState([]);
  const [hallFilter, setHallFilter] = useState("");
  const [hostFilter, setHostFilter] = useState("");
  const [memSearch, setMemSearch] = useState("");
  const [selectedCardId, setSelectedCardId] = useState("");
  const [graphData, setGraphData] = useState(null);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphWingFilter, setGraphWingFilter] = useState("");
  const [graphHostFilter, setGraphHostFilter] = useState("");
  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState("");
  const [noteCache, setNoteCache] = useState({});
  const [drawerCache, setDrawerCache] = useState({});
  const [setupInfo, setSetupInfo] = useState(null);
  const [barMetric, setBarMetric] = useState("tokens");
  const [heatMetric, setHeatMetric] = useState("activity");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [queryText, setQueryText] = useState("");
  const [recallHits, setRecallHits] = useState(null);
  const [codeText, setCodeText] = useState(
    'const hits = mem.search("Cordis", { limit: 6 });\nreturn hits.map(h => ({ id: h.id, hall: h.hall, title: h.title, score: Number(h.score.toFixed(2)) }));'
  );
  const [codeOut, setCodeOut] = useState("");
  const activeCwd = props.currentCwd?.();
  const copyText = async (key, text) => {
    if (!text) return;
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1500);
    } catch {
    }
  };
  const loadAll = useCallback(
    async (explicitWing) => {
      setLoading(true);
      setError("");
      try {
        const anRes = await fetchJson(`${BASE}/analytics`);
        if (anRes?.ok === false) {
          setError(anRes.error || "Daemon unavailable");
          setLoading(false);
          return;
        }
        setVersion(anRes.version || "");
        setAnalytics(anRes.analytics);
        const briefQ = new URLSearchParams();
        const targetWing = explicitWing !== void 0 ? explicitWing : selectedWing;
        if (targetWing) briefQ.set("wing", targetWing);
        else if (activeCwd) briefQ.set("cwd", activeCwd);
        const b = await fetchJson(`${BASE}/brief?${briefQ.toString()}`);
        setBrief(b);
        const resolvedWing = targetWing || b.wing_slug || "global";
        if (!targetWing && resolvedWing) setSelectedWing(resolvedWing);
        const memQ = new URLSearchParams({ limit: "100" });
        if (resolvedWing) memQ.set("wing", resolvedWing);
        if (hallFilter) memQ.set("hall", hallFilter);
        const m = await fetchJson(`${BASE}/memories?${memQ.toString()}`);
        const list = Array.isArray(m?.items) ? m.items : [];
        setMemories(list);
        if (list.length > 0 && !list.some((x) => x.id === selectedCardId)) {
          setSelectedCardId(list[0].id);
        } else if (list.length === 0) {
          setSelectedCardId("");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [activeCwd, hallFilter, selectedCardId, selectedWing]
  );
  const loadNote = useCallback(
    async (id) => {
      if (!id || noteCache[id]) return;
      try {
        const res = await fetchJson(`${BASE}/note?id=${encodeURIComponent(id)}`);
        if (res?.note) {
          setNoteCache((prev) => ({ ...prev, [id]: res.note }));
        }
      } catch {
      }
    },
    [noteCache]
  );
  const loadGraph = useCallback(
    async (wingOvr, hostOvr) => {
      setGraphLoading(true);
      try {
        const q = new URLSearchParams({ limit: "160" });
        const w = wingOvr !== void 0 ? wingOvr : graphWingFilter;
        const ho = hostOvr !== void 0 ? hostOvr : graphHostFilter;
        if (w) q.set("wing", w);
        if (ho) q.set("host", ho);
        const res = await fetchJson(`${BASE}/graph?${q.toString()}`);
        const g = res?.graph;
        setGraphData(g);
        const nodes = Array.isArray(g?.nodes) ? g.nodes : [];
        if (nodes.length > 0 && !nodes.some((n) => n.id === selectedGraphNodeId)) {
          const top = [...nodes].sort((a, b) => (b.degree ?? 0) - (a.degree ?? 0))[0];
          setSelectedGraphNodeId(top.id);
          void loadNote(top.id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setGraphLoading(false);
      }
    },
    [graphHostFilter, graphWingFilter, loadNote, selectedGraphNodeId]
  );
  useEffect(() => {
    void loadAll();
  }, [hallFilter]);
  const loadAgentStatus = useCallback(async () => {
    try {
      const res = await fetchJson(`${BASE}/agent/config`);
      setAgentStatus(res);
      const p = String(res?.config?.provider ?? "").trim();
      const m = String(res?.config?.model ?? "").trim();
      setAgentModelRef(p && m ? `${p}/${m}` : m);
      setAgentBudgetInput(String(res?.config?.dailyTokenBudget ?? 0));
    } catch {
    }
  }, []);
  const saveAgentPatch = async (patch) => {
    setAgentSaving(true);
    try {
      const res = await fetchJson(`${BASE}/agent/config`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(patch)
      });
      setAgentStatus(res);
      const p = String(res?.config?.provider ?? "").trim();
      const m = String(res?.config?.model ?? "").trim();
      setAgentModelRef(p && m ? `${p}/${m}` : m);
      setAgentBudgetInput(String(res?.config?.dailyTokenBudget ?? 0));
    } catch (err) {
      setAgentRunOut(`\u4FDD\u5B58\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setAgentSaving(false);
    }
  };
  const runAgentSleepNow = async () => {
    setAgentSaving(true);
    setAgentRunOut("\u6D77\u9A6C\u4F53\u6B63\u5728\u540E\u53F0\u6574\u7406\u8BB0\u5FC6...");
    try {
      const res = await fetchJson(`${BASE}/agent/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wing_slug: selectedWing || void 0 })
      });
      setAgentRunOut(JSON.stringify(res, null, 2));
      void loadAgentStatus();
      void loadAll(selectedWing);
    } catch (err) {
      setAgentRunOut(`\u6574\u7406\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setAgentSaving(false);
    }
  };
  const runLintAudit = async (autoFix) => {
    setLintLoading(true);
    try {
      const res = autoFix ? await fetchJson(`${BASE}/lint/fix`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wing_slug: selectedWing || void 0 })
      }) : await fetchJson(`${BASE}/lint${selectedWing ? `?wing=${encodeURIComponent(selectedWing)}` : ""}`);
      setLintReport(res?.report ?? res);
    } catch (err) {
      setLintReport({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setLintLoading(false);
    }
  };
  useEffect(() => {
    if (view === "setup" && !setupInfo) {
      fetchJson(`${BASE}/setup`).then((res) => setSetupInfo(res)).catch(() => {
      });
    }
    if (view === "agent" && !agentStatus) {
      void loadAgentStatus();
    }
    if (view === "graph" && !graphData) {
      void loadGraph();
    }
  }, [view, setupInfo, graphData, agentStatus]);
  useEffect(() => {
    if (view === "palace" && selectedCardId) {
      void loadNote(selectedCardId);
    }
  }, [view, selectedCardId]);
  useEffect(() => {
    if (view === "graph" && selectedGraphNodeId) {
      void loadNote(selectedGraphNodeId);
    }
  }, [view, selectedGraphNodeId]);
  const onWingSelect = (wing, jumpToPalace = false) => {
    setSelectedWing(wing);
    if (jumpToPalace) setView("palace");
    void loadAll(wing);
  };
  const onLoadDrawer = async (drawerId) => {
    if (!drawerId || drawerCache[drawerId]) return;
    try {
      const res = await fetchJson(`${BASE}/drawer?id=${encodeURIComponent(drawerId)}`);
      if (res?.drawer) {
        setDrawerCache((prev) => ({ ...prev, [drawerId]: res.drawer }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const onRecall = async () => {
    if (!queryText.trim()) return;
    setError("");
    try {
      const res = await fetchJson(`${BASE}/recall`, {
        method: "POST",
        body: JSON.stringify({
          query: queryText,
          wing_slug: selectedWing || void 0,
          cwd: activeCwd,
          limit: 10
        })
      });
      setRecallHits(Array.isArray(res?.hits) ? res.hits : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const onRunCode = async () => {
    if (!codeText.trim()) return;
    setError("");
    try {
      const res = await fetchJson(`${BASE}/code`, {
        method: "POST",
        body: JSON.stringify({
          script: codeText,
          wing_slug: selectedWing || void 0,
          cwd: activeCwd,
          allow_write: false
        })
      });
      setCodeOut(JSON.stringify(res, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const stats = analytics?.stats;
  const wings = Array.isArray(analytics?.wing_breakdown) ? analytics.wing_breakdown : [];
  const hallBreakdown = Array.isArray(analytics?.hall_breakdown) ? analytics.hall_breakdown : [];
  const health = analytics?.health || { active_fresh: 0, active_reinforced: 0, superseded: 0, archived: 0 };
  const topKeywords = Array.isArray(analytics?.top_keywords) ? analytics.top_keywords : [];
  const recentTunnels = Array.isArray(analytics?.recent_tunnels) ? analytics.recent_tunnels : [];
  const platformBreakdown = Array.isArray(analytics?.platform_breakdown) ? analytics.platform_breakdown : [];
  const availableHosts = [.../* @__PURE__ */ new Set([
    ...platformBreakdown.map((p) => p.host),
    ...memories.map((m) => String(m.source_host || "")).filter(Boolean)
  ])];
  const filteredMemories = memories.filter((m) => {
    if (hostFilter && String(m.source_host || "").toLowerCase() !== hostFilter) return false;
    if (!memSearch.trim()) return true;
    const q = memSearch.toLowerCase();
    return String(m.title || "").toLowerCase().includes(q) || String(m.summary || "").toLowerCase().includes(q) || String(m.source_host || "").toLowerCase().includes(q) || Array.isArray(m.keywords) && m.keywords.some((k) => k.toLowerCase().includes(q));
  });
  const activeCard = filteredMemories.find((m) => m.id === selectedCardId) || filteredMemories[0] || null;
  const activeNoteDetail = activeCard ? noteCache[activeCard.id] : void 0;
  const navigateInPalace = (targetOrId) => {
    const clean = targetOrId.trim().toLowerCase();
    const match = memories.find(
      (m) => String(m.id).toLowerCase() === clean || String(m.title).toLowerCase() === clean
    );
    if (match) {
      setHostFilter("");
      setSelectedCardId(match.id);
      void loadNote(match.id);
    } else {
      setSelectedGraphNodeId(targetOrId);
      setView("graph");
      void loadGraph("", "");
      void loadNote(targetOrId);
    }
  };
  return h(
    "div",
    { className: "mx-root", "data-mx-surface": "" },
    // Header
    h(
      "div",
      { className: "mx-header" },
      h(
        "div",
        { className: "mx-header-left" },
        h("h2", { className: "mx-header-title" }, "MemoryX \u8BB0\u5FC6\u4E2D\u67A2"),
        version ? h("span", { className: "mx-pill" }, h("span", { className: "mx-dot-live" }), `v${version}`) : null,
        wings.length > 0 ? h(
          "select",
          {
            className: "mx-select",
            value: selectedWing || brief?.wing_slug || "global",
            onChange: (e) => onWingSelect(e.target.value)
          },
          wings.map((w) => h("option", { key: w.slug, value: w.slug }, `${w.name} (${w.slug})`))
        ) : null
      ),
      h(
        "div",
        { className: "mx-row" },
        h(
          "div",
          { className: "mx-seg" },
          [
            ["overview", "\u603B\u89C8\u4EEA\u8868\u76D8"],
            ["graph", "\u661F\u7CFB\u56FE\u8C31"],
            ["palace", `\u7B14\u8BB0\u4E0E\u5BAB\u6BBF (${memories.length})`],
            ["brief", "L1 \u7B80\u62A5"],
            ["search", "\u68C0\u7D22 & Code Mode"],
            ["agent", "\u6D77\u9A6C\u4F53\u8BBE\u7F6E"],
            ["setup", "\u591A\u5BBF\u4E3B\u63A5\u5165"]
          ].map(
            ([id, label]) => h(
              "button",
              {
                key: id,
                className: `mx-seg-btn ${view === id ? "active" : ""}`,
                onClick: () => setView(id)
              },
              label
            )
          )
        ),
        h(
          "button",
          { className: "mx-btn secondary", disabled: loading, onClick: () => void loadAll(selectedWing) },
          loading ? "\u52A0\u8F7D\u4E2D..." : "\u5237\u65B0"
        ),
        h(
          "span",
          {
            className: "mx-pill",
            style: {
              borderColor: "rgba(52,211,153,0.4)",
              color: "#34d399",
              background: "rgba(16,185,129,0.08)",
              cursor: "pointer"
            },
            title: analytics?.auto_evolution?.last_run_at ? `\u6700\u8FD1\u81EA\u52A8\u8FDB\u5316\uFF1A${String(analytics.auto_evolution.last_run_at)}` : "\u5168\u81EA\u52A8\u540E\u53F0\u63D0\u53D6\u3001\u5408\u5E76\u3001\u664B\u5347\u4E0E\u5F52\u6863\u4E2D",
            onClick: () => setView("overview")
          },
          "\u25CF \u5168\u81EA\u52A8\u8FDB\u5316\u4E2D"
        )
      )
    ),
    error ? h("div", { className: "mx-err" }, error) : null,
    // VIEW 1: Bento Overview Dashboard
    view === "overview" && analytics ? h(
      "div",
      null,
      // Row 1: 2x3 KPIs + 7d Bar Chart + 42d Heatmap
      h(
        "div",
        { className: "mx-bento-top" },
        h(
          "div",
          { className: "mx-kpi-grid" },
          [
            ["\u6D3B\u8DC3\u8BB0\u5FC6", String(stats?.active_memories_count ?? 0), `\u5C55\u5385\u8986\u76D6 ${hallBreakdown.filter((x) => x.count > 0).length}/6`],
            ["\u4F30\u7B97\u7701 Token", formatCompact(stats?.est_tokens_saved ?? 0), `\u5DF2\u66FF\u4EE3\u65E7\u51B3\u7B56 ${stats?.superseded_memories_count ?? 0}`],
            ["L3 \u539F\u6587\u62BD\u5C49", String(stats?.drawers_count ?? 0), "\u4E0D\u53EF\u53D8\u539F\u6587\u4FDD\u771F"],
            ["\u7D2F\u8BA1\u53EC\u56DE\u5F3A\u5316", String(stats?.total_recalls ?? 0), `\u5DF2\u5F3A\u5316\u5361\u7247 ${health.active_reinforced}`],
            ["\u8DE8\u9879\u76EE\u96A7\u9053", String(stats?.tunnels_count ?? 0), `\u9879\u76EE Wing ${stats?.wings_count ?? 0} \u4E2A`],
            ["L1 \u7B80\u62A5\u4F53\u79EF", `${brief?.est_tokens ?? 0}`, "\u7EA6 Tokens / \u4F1A\u8BDD"]
          ].map(
            ([label, val, sub]) => h(
              "div",
              { className: "mx-kpi-tile", key: label },
              h("div", { className: "mx-kpi-label" }, label),
              h("div", { className: "mx-kpi-val" }, val),
              h("div", { className: "mx-kpi-sub" }, sub)
            )
          )
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u8FD1 7 \u5929\u52A8\u6001"),
            h(
              "div",
              { className: "mx-seg" },
              [
                ["tokens", "\u7701 Token"],
                ["memories", "\u65B0\u589E\u8BB0\u5FC6"]
              ].map(
                ([k, lbl]) => h(
                  "button",
                  {
                    key: k,
                    className: `mx-seg-btn ${barMetric === k ? "active" : ""}`,
                    style: { padding: "2px 8px", fontSize: 11 },
                    onClick: () => setBarMetric(k)
                  },
                  lbl
                )
              )
            )
          ),
          h(BarChart7d, { days: analytics.daily_7d || [], metric: barMetric })
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "42 \u5929\u6D3B\u8DC3\u5EA6"),
            h(
              "div",
              { className: "mx-seg" },
              [
                ["activity", "\u5199\u5165"],
                ["tokens", "Token"]
              ].map(
                ([k, lbl]) => h(
                  "button",
                  {
                    key: k,
                    className: `mx-seg-btn ${heatMetric === k ? "active" : ""}`,
                    style: { padding: "2px 8px", fontSize: 11 },
                    onClick: () => setHeatMetric(k)
                  },
                  lbl
                )
              )
            )
          ),
          h(Heatmap42d, { days: analytics.heatmap_42d || [], metric: heatMetric })
        )
      ),
      // Row 2: Two Donut Cards
      h(
        "div",
        { className: "mx-bento-mid" },
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u5BAB\u6BBF\u5C55\u5385\u5206\u5E03"),
            h("span", { className: "mx-card-sub" }, `\u5171 ${stats?.active_memories_count ?? 0} \u6761\u6D3B\u8DC3\u5361\u7247`)
          ),
          h(
            "div",
            { className: "mx-donut-wrap" },
            h(DonutChart, {
              centerValue: String(stats?.active_memories_count ?? 0),
              centerLabel: "\u6D3B\u8DC3\u8BB0\u5FC6",
              segments: hallBreakdown.map((x) => ({
                label: x.hall,
                value: x.count,
                color: HALL_META[x.hall]?.color ?? "#94a3b8"
              }))
            }),
            h(
              "div",
              { className: "mx-legend-grid" },
              hallBreakdown.map(
                (x) => h(
                  "div",
                  { className: "mx-legend-item", key: x.hall },
                  h(
                    "div",
                    { className: "mx-legend-left" },
                    h("span", {
                      className: "mx-dot",
                      style: { background: HALL_META[x.hall]?.color ?? "#94a3b8" }
                    }),
                    h(
                      "div",
                      null,
                      h("div", { className: "mx-legend-name" }, x.label_zh),
                      h("div", { className: "mx-legend-sub" }, `${x.count} \u6761`)
                    )
                  ),
                  h("span", { className: "mx-legend-pct" }, `${x.percent}%`)
                )
              )
            )
          )
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u8BB0\u5FC6\u5065\u5EB7\u4E0E\u4EE3\u8C22"),
            h("span", { className: "mx-card-sub" }, "\u53CC\u65F6\u6001 + \u827E\u5BBE\u6D69\u65AF\u5F3A\u5316")
          ),
          h(
            "div",
            { className: "mx-donut-wrap" },
            h(DonutChart, {
              centerValue: String(
                health.active_fresh + health.active_reinforced + health.superseded + health.archived
              ),
              centerLabel: "\u603B\u751F\u547D\u5468\u671F",
              segments: [
                { label: "\u5DF2\u5F3A\u5316", value: health.active_reinforced, color: "#34d399" },
                { label: "\u65B0\u5F55\u5165", value: health.active_fresh, color: "#60a5fa" },
                { label: "\u5DF2\u66FF\u4EE3", value: health.superseded, color: "#fbbf24" },
                { label: "\u5DF2\u5F52\u6863", value: health.archived, color: "#94a3b8" }
              ]
            }),
            h(
              "div",
              { className: "mx-legend-grid" },
              [
                ["\u5DF2\u5F3A\u5316\u8BB0\u5FC6", health.active_reinforced, "#34d399", "\u547D\u4E2D\u5E76\u52A0\u56FA"],
                ["\u5F85\u5F3A\u5316\u65B0\u5361", health.active_fresh, "#60a5fa", "\u6D3B\u8DC3\u5F85\u547D\u4E2D"],
                ["\u5DF2\u53CC\u65F6\u6001\u66FF\u4EE3", health.superseded, "#fbbf24", "\u4FDD\u7559\u53EF\u8FFD\u6EAF"],
                ["\u5DF2\u5408\u5E76\u5F52\u6863", health.archived, "#94a3b8", "\u53BB\u91CD\u6C89\u5E95"]
              ].map(
                ([name, val, col, sub]) => h(
                  "div",
                  { className: "mx-legend-item", key: String(name) },
                  h(
                    "div",
                    { className: "mx-legend-left" },
                    h("span", { className: "mx-dot", style: { background: String(col) } }),
                    h(
                      "div",
                      null,
                      h("div", { className: "mx-legend-name" }, String(name)),
                      h("div", { className: "mx-legend-sub" }, String(sub))
                    )
                  ),
                  h("span", { className: "mx-legend-pct" }, String(val))
                )
              )
            )
          ),
          analytics.auto_evolution ? h(
            "div",
            {
              style: {
                marginTop: 10,
                paddingTop: 8,
                borderTop: "1px solid rgba(127,127,127,0.16)",
                fontSize: 11,
                color: "#94a3b8",
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8
              }
            },
            h(
              "span",
              null,
              analytics.auto_evolution.last_run_at ? `\u25CF \u5168\u81EA\u52A8\u5DE1\u68C0\u8FD0\u884C\u4E2D \xB7 \u6700\u8FD1\u6574\u7406\uFF1A${String(analytics.auto_evolution.last_run_at).slice(0, 19).replace("T", " ")}` : "\u25CF \u5168\u81EA\u52A8\u5DE1\u68C0\u8FD0\u884C\u4E2D\uFF08\u7A7A\u95F2 60s \u6216\u6BCF 5 \u8F6E\u81EA\u52A8\u6574\u7406\u5F52\u6863\uFF09"
            ),
            analytics.auto_evolution.last_report ? h(
              "span",
              null,
              `\u81EA\u52A8\u5F52\u6863 ${analytics.auto_evolution.last_report.auto_archived ?? 0} \xB7 \u5408\u5E76 ${analytics.auto_evolution.last_report.merged_duplicates ?? 0} \xB7 \u66FF\u4EE3 ${analytics.auto_evolution.last_report.superseded_conflicts ?? 0} \xB7 \u8DE8\u9879\u76EE\u664B\u5347 ${analytics.auto_evolution.last_report.promoted_global ?? 0}`
            ) : null
          ) : null
        )
      ),
      // Row 3: Wings + Keywords + Tunnels
      h(
        "div",
        { className: "mx-bento-bot" },
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u9879\u76EE\u5206\u5E03 (Wings)"),
            h("span", { className: "mx-card-sub" }, `${wings.length} \u4E2A\u9879\u76EE`)
          ),
          h(
            "div",
            { className: "mx-dist-list" },
            (() => {
              const maxW = Math.max(1, ...wings.map((w) => w.memories_count + w.drawers_count));
              return wings.slice(0, 6).map((w, idx) => {
                const tot = w.memories_count + w.drawers_count;
                const col = WING_COLORS[idx % WING_COLORS.length];
                return h(
                  "div",
                  {
                    className: "mx-dist-row",
                    key: w.slug,
                    onClick: () => onWingSelect(w.slug, true)
                  },
                  h(
                    "div",
                    { className: "mx-dist-top" },
                    h(
                      "div",
                      { className: "mx-row", style: { gap: 6 } },
                      h("span", { className: "mx-dot", style: { background: col } }),
                      h("span", null, w.name)
                    ),
                    h("span", { className: "mx-muted" }, `${w.memories_count} \u5361 \xB7 ${w.drawers_count} \u62BD\u5C49`)
                  ),
                  h(
                    "div",
                    { className: "mx-bar-track" },
                    h("div", {
                      className: "mx-bar-fill",
                      style: { width: `${Math.max(4, tot / maxW * 100)}%`, background: col }
                    })
                  )
                );
              });
            })()
          )
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u6765\u6E90 Agent \u5E73\u53F0"),
            h("span", { className: "mx-card-sub" }, `${platformBreakdown.length} \u4E2A\u5BBF\u4E3B`)
          ),
          platformBreakdown.length === 0 ? h("div", { className: "mx-muted" }, "\u6765\u81EA DSH / Antigravity / Claude Code / Cursor \u7684\u8BB0\u5FC6\u4F1A\u81EA\u52A8\u6807\u6CE8\u6765\u6E90\u5E73\u53F0\u3002") : h(
            "div",
            { className: "mx-dist-list" },
            (() => {
              const maxP = Math.max(1, ...platformBreakdown.map((p) => p.memories_count + p.drawers_count));
              return platformBreakdown.slice(0, 6).map((p) => {
                const pm = getPlatformMeta(p.host);
                const tot = p.memories_count + p.drawers_count;
                return h(
                  "div",
                  {
                    className: "mx-dist-row",
                    key: p.host,
                    onClick: () => {
                      setGraphHostFilter(p.host);
                      setView("graph");
                      void loadGraph(graphWingFilter, p.host);
                    }
                  },
                  h(
                    "div",
                    { className: "mx-dist-top" },
                    h(PlatformBadge, { host: p.host }),
                    h("span", { className: "mx-muted" }, `${p.memories_count} \u5361 \xB7 ${p.drawers_count} \u62BD\u5C49`)
                  ),
                  h(
                    "div",
                    { className: "mx-bar-track" },
                    h("div", {
                      className: "mx-bar-fill",
                      style: { width: `${Math.max(4, tot / maxP * 100)}%`, background: pm.color }
                    })
                  )
                );
              });
            })()
          )
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u9AD8\u9891\u6982\u5FF5\u8BCD"),
            h("span", { className: "mx-card-sub" }, `${topKeywords.length} \u4E2A\u6807\u7B7E`)
          ),
          topKeywords.length === 0 ? h("div", { className: "mx-muted" }, "\u5199\u5165\u6216\u81EA\u52A8\u63D0\u70BC\u8BB0\u5FC6\u540E\u5C55\u793A\u5173\u952E\u8BCD\u5206\u5E03\u3002") : h(
            "div",
            { className: "mx-dist-list" },
            (() => {
              const maxK = Math.max(1, ...topKeywords.map((k) => k[1]));
              return topKeywords.slice(0, 6).map(([kw, cnt], idx) => {
                const col = WING_COLORS[(idx + 2) % WING_COLORS.length];
                return h(
                  "div",
                  { className: "mx-dist-row", key: kw },
                  h(
                    "div",
                    { className: "mx-dist-top" },
                    h(
                      "div",
                      { className: "mx-row", style: { gap: 6 } },
                      h("span", { className: "mx-dot", style: { background: col } }),
                      h("span", null, kw)
                    ),
                    h("span", { className: "mx-muted" }, `\xD7${cnt}`)
                  ),
                  h(
                    "div",
                    { className: "mx-bar-track" },
                    h("div", {
                      className: "mx-bar-fill",
                      style: { width: `${Math.max(6, cnt / maxK * 100)}%`, background: col }
                    })
                  )
                );
              });
            })()
          )
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u8DE8\u9879\u76EE\u7ECF\u9A8C\u96A7\u9053"),
            h("span", { className: "mx-card-sub" }, `${recentTunnels.length} \u6761\u8FDE\u63A5`)
          ),
          recentTunnels.length === 0 ? h(
            "div",
            { className: "mx-muted" },
            "\u5F53\u591A\u4E2A\u9879\u76EE\u51FA\u73B0\u76F8\u4F3C\u8E29\u5751\u6216\u65B0\u51B3\u7B56\u66FF\u4EE3\u65E7\u51B3\u7B56\u65F6\uFF0C\u540E\u53F0\u5168\u81EA\u52A8\u5F15\u64CE\u4F1A\u81EA\u52A8\u5EFA\u7ACB\u8DE8\u9879\u76EE\u96A7\u9053\u5E76\u540C\u6B65 Vault\u3002"
          ) : h(
            "div",
            { className: "mx-dist-list" },
            recentTunnels.slice(0, 5).map(
              (t) => h(
                "div",
                { key: t.id, style: { fontSize: 12, paddingBottom: 4, borderBottom: "1px solid rgba(127,127,127,0.12)" } },
                h("div", { style: { fontWeight: 600 } }, `${t.relation}`),
                h("div", { className: "mx-muted" }, t.note || `${t.from_memory_id.slice(0, 10)} \u2192 ${t.to_memory_id.slice(0, 10)}`)
              )
            )
          )
        )
      )
    ) : null,
    // VIEW 1.5: Obsidian Galaxy Knowledge Graph
    view === "graph" ? h(GalaxyGraphView, {
      graph: graphData,
      loading: graphLoading,
      wingFilter: graphWingFilter,
      hostFilter: graphHostFilter,
      wings,
      selectedNodeId: selectedGraphNodeId,
      noteCache,
      drawerCache,
      onWingFilterChange: (w) => {
        setGraphWingFilter(w);
        void loadGraph(w, graphHostFilter);
      },
      onHostFilterChange: (ho) => {
        setGraphHostFilter(ho);
        void loadGraph(graphWingFilter, ho);
      },
      onSelectNode: (id) => {
        setSelectedGraphNodeId(id);
        void loadNote(id);
      },
      onLoadDrawer,
      onOpenInPalace: (card) => {
        setSelectedWing(card.wing_slug || "");
        setHostFilter("");
        setSelectedCardId(card.id);
        setView("palace");
        void loadAll(card.wing_slug || "");
        void loadNote(card.id);
      },
      onRefresh: () => void loadGraph()
    }) : null,
    // VIEW 2: Master-Detail Obsidian Notes & Palace Explorer
    view === "palace" ? h(
      "div",
      null,
      h(
        "div",
        { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 12 } },
        h(
          "div",
          { className: "mx-row" },
          h(
            "div",
            { className: "mx-seg" },
            [["", "\u5168\u90E8"], ...Object.entries(HALL_META).map(([k, v]) => [k, v.label])].map(
              ([id, lbl]) => h(
                "button",
                {
                  key: id,
                  className: `mx-seg-btn ${hallFilter === id ? "active" : ""}`,
                  onClick: () => setHallFilter(id)
                },
                lbl
              )
            )
          ),
          h(
            "select",
            {
              className: "mx-select",
              value: hostFilter,
              onChange: (e) => setHostFilter(e.target.value)
            },
            h("option", { value: "" }, "\u5168\u90E8\u6765\u6E90\u5E73\u53F0"),
            availableHosts.map((ho) => h("option", { key: ho, value: ho }, getPlatformMeta(ho).label))
          ),
          h("input", {
            className: "mx-input",
            placeholder: "\u7B5B\u9009\u6807\u9898 / \u5173\u952E\u8BCD / \u5E73\u53F0...",
            value: memSearch,
            onChange: (e) => setMemSearch(e.target.value)
          })
        ),
        h(
          "span",
          { className: "mx-card-sub" },
          "\u652F\u6301 [[\u53CC\u94FE]] \u4E0E\u53CD\u5411\u94FE\u63A5\uFF0C\u5168\u81EA\u52A8\u84B8\u998F\u5F52\u6863\u5E76\u540C\u6B65\u81F3 Obsidian Vault"
        )
      ),
      h(
        "div",
        { className: "mx-palace-grid" },
        h(
          "div",
          null,
          filteredMemories.length === 0 ? h("div", { className: "mx-bento-card mx-muted" }, "\u5F53\u524D\u8FC7\u6EE4\u6761\u4EF6\u4E0B\u6682\u65E0\u8BB0\u5FC6\u7B14\u8BB0\u3002") : filteredMemories.map((m) => {
            const meta = HALL_META[m.hall] || { label: m.hall, color: "#94a3b8" };
            const isSel = activeCard?.id === m.id;
            return h(
              "div",
              {
                key: m.id,
                className: `mx-list-item ${isSel ? "selected" : ""}`,
                onClick: () => {
                  setSelectedCardId(m.id);
                  void loadNote(m.id);
                }
              },
              h(
                "div",
                { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 4 } },
                h(
                  "div",
                  { className: "mx-row", style: { gap: 5 } },
                  h(
                    "span",
                    { className: "mx-hall-tag", style: { background: `${meta.color}22`, color: meta.color } },
                    meta.label
                  ),
                  h(PlatformBadge, { host: m.source_host })
                ),
                h("span", { className: "mx-muted" }, `${m.room_slug} \xB7 \u53EC\u56DE ${m.recall_count}`)
              ),
              h("div", { style: { fontWeight: 600, marginBottom: 3 } }, m.title),
              h("div", { className: "mx-muted" }, String(m.summary || "").slice(0, 110))
            );
          })
        ),
        activeCard ? h(ObsidianNoteInspector, {
          card: activeCard,
          noteDetail: activeNoteDetail,
          drawerCache,
          onLoadDrawer,
          onNavigateTarget: navigateInPalace,
          onFocusInGraph: (cardId) => {
            setGraphWingFilter("");
            setGraphHostFilter("");
            setSelectedGraphNodeId(cardId);
            setView("graph");
            void loadGraph("", "");
            void loadNote(cardId);
          }
        }) : h("div", { className: "mx-bento-card mx-muted" }, "\u5DE6\u4FA7\u9009\u62E9\u4E00\u5F20\u8BB0\u5FC6\u7B14\u8BB0\u5373\u53EF\u67E5\u770B\u53CC\u94FE\u51FA\u94FE/\u53CD\u5411\u94FE\u63A5\u3001\u6765\u6E90\u5E73\u53F0\u4E0E Obsidian \u6E90\u7801\u3002")
      )
    ) : null,
    // VIEW 3: L1 Brief
    view === "brief" ? h(
      "div",
      { className: "mx-bento-card" },
      h(
        "div",
        { className: "mx-card-head" },
        h(
          "div",
          null,
          h("div", { className: "mx-card-title" }, `L0 + L1 \u51B7\u542F\u52A8\u7B80\u62A5 \xB7 ${brief?.wing_slug ?? "global"}`),
          h(
            "div",
            { className: "mx-card-sub" },
            `\u7EA6 ${brief?.est_tokens ?? 0} tokens\uFF08\u6BCF\u6B21\u65B0\u5F00\u4F1A\u8BDD\u6216\u5207\u6362 Claude Code / Cursor / Antigravity \u65F6\u81EA\u52A8\u6302\u8F7D\uFF0C\u907F\u514D\u91CD\u590D\u626B\u63CF\u4EE3\u7801\u5E93\uFF09`
          )
        ),
        h(
          "button",
          { className: "mx-btn secondary", onClick: () => void copyText("brief", brief?.combined || "") },
          copiedKey === "brief" ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u7B80\u62A5"
        )
      ),
      h("pre", { className: "mx-pre" }, brief?.combined || "\u6682\u65E0\u7B80\u62A5\u5185\u5BB9")
    ) : null,
    // VIEW 4: Recall & Code Mode
    view === "search" ? h(
      "div",
      { className: "mx-bento-mid" },
      h(
        "div",
        { className: "mx-bento-card" },
        h("div", { className: "mx-card-head" }, h("span", { className: "mx-card-title" }, "\u6DF7\u5408\u68C0\u7D22\u8C03\u8BD5 (BM25 + \u5411\u91CF + \u8870\u51CF)")),
        h(
          "div",
          { className: "mx-row", style: { marginBottom: 10 } },
          h("input", {
            className: "mx-input",
            style: { flex: 1 },
            placeholder: "\u8F93\u5165\u4E2D\u82F1\u6587\u6216\u4EE3\u7801\u6807\u8BC6\u7B26...",
            value: queryText,
            onChange: (e) => setQueryText(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter") void onRecall();
            }
          }),
          h("button", { className: "mx-btn", onClick: () => void onRecall() }, "\u68C0\u7D22")
        ),
        recallHits === null ? h("div", { className: "mx-muted" }, "\u8F93\u5165\u5173\u952E\u8BCD\u6D4B\u8BD5\u6DF7\u5408\u53EC\u56DE\u4E0E RRF \u5206\u6570\u62C6\u89E3\u3002") : recallHits.length === 0 ? h("div", { className: "mx-muted" }, "\u672A\u547D\u4E2D\u8BB0\u5FC6\u3002") : recallHits.map(
          (hit) => h(
            "div",
            { className: "mx-list-item", key: hit.memory.id },
            h(
              "div",
              { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 4 } },
              h("strong", null, hit.memory.title),
              h("span", { className: "mx-pill" }, `score ${Number(hit.score).toFixed(2)}`)
            ),
            h("div", { className: "mx-muted", style: { marginBottom: 4 } }, hit.memory.summary),
            h(
              "div",
              { className: "mx-card-sub" },
              `FTS=#${hit.breakdown?.fts_rank ?? "-"} \xB7 Vec=#${hit.breakdown?.vec_rank ?? "-"} \xB7 Scope=${hit.breakdown?.scope_boost}x \xB7 Decay=${Number(hit.breakdown?.decay_factor ?? 1).toFixed(2)}`
            )
          )
        )
      ),
      h(
        "div",
        { className: "mx-bento-card" },
        h(
          "div",
          { className: "mx-card-head" },
          h("span", { className: "mx-card-title" }, "Code Mode \u6C99\u7BB1 (Boa JS)"),
          h(
            "div",
            { className: "mx-row" },
            [
              ["\u9AD8\u5371\u8E29\u5751", 'return mem.search("pitfall", { hall: "pitfalls", limit: 5 }).map(x => x.title);'],
              ["\u5168\u5C40\u7EDF\u8BA1", "return mem.stats();"]
            ].map(
              ([lbl, script]) => h(
                "button",
                {
                  key: lbl,
                  className: "mx-btn secondary",
                  style: { padding: "3px 8px", fontSize: 11 },
                  onClick: () => setCodeText(script)
                },
                lbl
              )
            )
          )
        ),
        h("textarea", {
          className: "mx-textarea",
          rows: 6,
          value: codeText,
          onChange: (e) => setCodeText(e.target.value)
        }),
        h(
          "div",
          { className: "mx-row", style: { margin: "8px 0" } },
          h("button", { className: "mx-btn", onClick: () => void onRunCode() }, "\u6267\u884C\u6C99\u7BB1\u811A\u672C"),
          h("span", { className: "mx-card-sub" }, "\u96F6\u6587\u4EF6\u7CFB\u7EDF/\u7F51\u7EDC\u6743\u9650\uFF0C\u4EC5\u66B4\u9732 mem.* SDK")
        ),
        codeOut ? h("pre", { className: "mx-pre" }, codeOut) : null
      )
    ) : null,
    // VIEW 5: Hippocampus Memory Agent Settings + Health Lint
    view === "agent" ? (() => {
      const cfg = agentStatus?.config || {
        enabled: false,
        provider: "",
        model: "",
        dailyBudgetEnabled: false,
        dailyTokenBudget: 0,
        autoIngest: true
      };
      const usage = agentStatus?.usage || { date: "", totalTokens: 0, callsCount: 0 };
      const budget = agentStatus?.budget || { unlimited: true, usedTokens: 0, limitTokens: 0 };
      const providers = Array.isArray(agentStatus?.providers) ? agentStatus.providers : [];
      const parseRef = (ref) => {
        const idx = ref.indexOf("/");
        if (idx > 0) return { provider: ref.slice(0, idx).trim(), model: ref.slice(idx + 1).trim() };
        return { provider: cfg.provider || "", model: ref.trim() };
      };
      return h(
        "div",
        { className: "mx-bento-mid" },
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u6D77\u9A6C\u4F53\u8BB0\u5FC6\u667A\u80FD\u4F53\uFF08DSH \u6A21\u578B\u526F\u8111\uFF09"),
            h(
              "span",
              { className: "mx-pill" },
              agentStatus?.llmAvailable ? "\u5BBF\u4E3B LLM \u5DF2\u5C31\u7EEA" : "\u4EC5\u672C\u5730 Rust \u89C4\u5219\u6A21\u5F0F"
            )
          ),
          h(
            "div",
            { className: "mx-card-sub", style: { marginBottom: 10 } },
            "\u542F\u7528\u540E\uFF0CMemoryX \u5C06\u5728\u540E\u53F0\u7A7A\u95F2\u671F\u590D\u7528\u4F60\u5728 DSH \u4E2D\u914D\u7F6E\u7684\u6A21\u578B\u6267\u884C\u8BED\u4E49\u84B8\u998F\u3001\u51B2\u7A81\u88C1\u51B3\u4E0E L1 \u7B80\u62A5\u91CD\u7F16\uFF1B\u70ED\u8DEF\u5F84\u53EC\u56DE\u4ECD 100% \u672C\u5730\u6BEB\u79D2\u7EA7\u6267\u884C\u3002\u672A\u542F\u7528\u3001\u5931\u8D25\u6216\u8D85\u9884\u7B97\u65F6\u81EA\u52A8\u65E0\u7F1D\u56DE\u9000\u7EAF Rust \u89C4\u5219\u5F15\u64CE\u3002"
          ),
          h(
            "label",
            { className: "mx-row", style: { gap: 8, marginBottom: 10, cursor: "pointer" } },
            h("input", {
              type: "checkbox",
              checked: Boolean(cfg.enabled),
              disabled: agentSaving,
              onChange: (e) => void saveAgentPatch({ enabled: Boolean(e.target.checked) })
            }),
            h("span", null, "\u542F\u7528\u6D77\u9A6C\u4F53\u8BB0\u5FC6\u667A\u80FD\u4F53")
          ),
          h(
            "div",
            { style: { marginBottom: 10 } },
            h("div", { className: "mx-card-sub", style: { marginBottom: 4 } }, "\u9009\u62E9\u6216\u8F93\u5165\u6A21\u578B\uFF08provider/model\uFF09\uFF1A"),
            h(
              "div",
              { className: "mx-row", style: { gap: 8 } },
              providers.length > 0 ? h(
                "select",
                {
                  className: "mx-select",
                  value: providers.some((p) => (p.models || []).some((m) => `${p.id}/${m.id}` === agentModelRef)) ? agentModelRef : "",
                  onChange: (e) => {
                    const val = String(e.target.value);
                    if (!val) return;
                    setAgentModelRef(val);
                    const { provider, model } = parseRef(val);
                    void saveAgentPatch({ provider, model });
                  }
                },
                h("option", { value: "" }, "-- \u4ECE DSH \u5DF2\u914D\u7F6E\u6A21\u578B\u4E2D\u9009\u62E9 --"),
                providers.map(
                  (p) => h(
                    "optgroup",
                    { key: p.id, label: p.name || p.id },
                    (p.models || []).map(
                      (m) => h(
                        "option",
                        { key: `${p.id}/${m.id}`, value: `${p.id}/${m.id}` },
                        `${m.name || m.id} (${p.id}/${m.id})`
                      )
                    )
                  )
                )
              ) : null,
              h("input", {
                className: "mx-input",
                style: { minWidth: 200 },
                value: agentModelRef,
                placeholder: "provider/model",
                onChange: (e) => setAgentModelRef(String(e.target.value))
              }),
              h(
                "button",
                {
                  className: "mx-btn secondary",
                  disabled: agentSaving,
                  onClick: () => {
                    const { provider, model } = parseRef(agentModelRef);
                    void saveAgentPatch({ provider, model });
                  }
                },
                "\u4FDD\u5B58\u6A21\u578B"
              )
            )
          ),
          h(
            "div",
            {
              style: {
                padding: 10,
                borderRadius: 8,
                border: "1px solid rgba(148,163,184,0.2)",
                marginBottom: 10
              }
            },
            h(
              "label",
              { className: "mx-row", style: { gap: 8, marginBottom: 8, cursor: "pointer" } },
              h("input", {
                type: "checkbox",
                checked: Boolean(cfg.dailyBudgetEnabled),
                disabled: agentSaving,
                onChange: (e) => void saveAgentPatch({ dailyBudgetEnabled: Boolean(e.target.checked) })
              }),
              h("span", null, "\u9650\u5236\u6BCF\u65E5 Token \u9884\u7B97\uFF08\u5173\u95ED = \u65E0\u9650\u5236\uFF0C\u9002\u5408\u514D\u8D39\u6216\u672C\u5730\u6A21\u578B\uFF09")
            ),
            h(
              "div",
              { className: "mx-row", style: { gap: 6, flexWrap: "wrap" } },
              h("input", {
                className: "mx-input",
                type: "number",
                min: 0,
                style: { width: 130 },
                value: agentBudgetInput,
                disabled: !cfg.dailyBudgetEnabled || agentSaving,
                onChange: (e) => setAgentBudgetInput(String(e.target.value))
              }),
              h(
                "button",
                {
                  className: "mx-btn secondary",
                  disabled: !cfg.dailyBudgetEnabled || agentSaving,
                  onClick: () => void saveAgentPatch({
                    dailyBudgetEnabled: true,
                    dailyTokenBudget: Math.max(0, Math.floor(Number(agentBudgetInput) || 0))
                  })
                },
                "\u4FDD\u5B58\u4E0A\u9650"
              ),
              [
                ["\u65E0\u9650\u5236", 0, false],
                ["100K", 1e5, true],
                ["500K", 5e5, true],
                ["1M", 1e6, true]
              ].map(
                ([lbl, val, en2]) => h(
                  "button",
                  {
                    key: String(lbl),
                    className: "mx-btn secondary",
                    disabled: agentSaving,
                    onClick: () => {
                      setAgentBudgetInput(String(val));
                      void saveAgentPatch({ dailyBudgetEnabled: Boolean(en2), dailyTokenBudget: Number(val) });
                    }
                  },
                  String(lbl)
                )
              )
            ),
            h(
              "div",
              { className: "mx-card-sub", style: { marginTop: 8 } },
              `\u4ECA\u65E5\u5DF2\u7528\uFF1A${Number(usage.totalTokens || 0).toLocaleString()} tokens\uFF08${usage.callsCount || 0} \u6B21\u8C03\u7528\uFF09 \xB7 \u5F53\u524D\u7B56\u7565\uFF1A${budget.unlimited ? "\u65E0\u9650\u5236" : `${Number(budget.limitTokens || 0).toLocaleString()} tokens/\u5929`}`
            )
          ),
          h(
            "div",
            { className: "mx-row", style: { gap: 8 } },
            h(
              "button",
              { className: "mx-btn", disabled: agentSaving, onClick: () => void runAgentSleepNow() },
              agentSaving ? "\u5904\u7406\u4E2D..." : "\u7ACB\u5373\u6267\u884C\u4E00\u6B21\u7761\u7720\u6574\u7406"
            ),
            h(
              "button",
              { className: "mx-btn secondary", onClick: () => void loadAgentStatus() },
              "\u5237\u65B0\u6A21\u578B\u76EE\u5F55"
            )
          ),
          agentRunOut ? h("pre", { className: "mx-pre", style: { marginTop: 10 } }, agentRunOut) : null
        ),
        h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, "\u5927\u8111\u5065\u5EB7\u4F53\u68C0\uFF08OKF v0.3 Lint\uFF09")
          ),
          h(
            "div",
            { className: "mx-card-sub", style: { marginBottom: 10 } },
            "\u68C0\u67E5\u5E76\u81EA\u6108 superseded_by \u65AD\u94FE/\u73AF\u8DEF/\u591A\u8DF3\u94FE\u3001\u60AC\u7A7A Tunnel\u3001L1 \u7B80\u62A5\u8D85\u9884\u7B97\u3001\u8FC7\u671F\u4F4E\u6D3B\u5361\u7247\u4EE5\u53CA Vault \u5E7D\u7075\u6587\u4EF6\uFF08\u5E73\u65F6\u4F1A\u968F\u540E\u53F0\u81EA\u8FDB\u5316\u81EA\u52A8\u8FD0\u884C\uFF09\u3002"
          ),
          h(
            "div",
            { className: "mx-row", style: { gap: 8, marginBottom: 10 } },
            h(
              "button",
              { className: "mx-btn secondary", disabled: lintLoading, onClick: () => void runLintAudit(false) },
              lintLoading ? "\u68C0\u67E5\u4E2D..." : "\u53EA\u8BFB\u4F53\u68C0"
            ),
            h(
              "button",
              { className: "mx-btn", disabled: lintLoading, onClick: () => void runLintAudit(true) },
              lintLoading ? "\u4FEE\u590D\u4E2D..." : "\u4F53\u68C0\u5E76\u81EA\u52A8\u4FEE\u590D"
            )
          ),
          lintReport ? h("pre", { className: "mx-pre" }, JSON.stringify(lintReport, null, 2)) : h("div", { className: "mx-card-sub" }, "\u70B9\u51FB\u4E0A\u65B9\u6309\u94AE\u67E5\u770B\u5F53\u524D\u8BB0\u5FC6\u5E93\u5065\u5EB7\u5EA6\u62A5\u544A\u3002")
        )
      );
    })() : null,
    // VIEW 6: Multi-Host MCP Setup
    view === "setup" ? h(
      "div",
      { className: "mx-bento-mid" },
      [
        ["Antigravity MCP (~/.gemini/config/mcp_config.json)", "antigravity", setupInfo?.antigravity || "\u52A0\u8F7D\u4E2D..."],
        ["Antigravity \u81EA\u52A8\u5199\u5165\u4E0E\u6CE8\u5165 (~/.gemini/config/hooks.json)", "antigravity-hooks", setupInfo?.antigravity_hooks || "\u52A0\u8F7D\u4E2D..."],
        ["Claude Code MCP (CLI \u4E00\u6B65\u63A5\u5165)", "claude", setupInfo?.claude_code || "\u52A0\u8F7D\u4E2D..."],
        ["Claude Code \u81EA\u52A8\u5199\u5165\u4E0E\u538B\u7F29\u4FDD\u62A4 (~/.claude/settings.json)", "claude-hooks", setupInfo?.claude_code_hooks || "\u52A0\u8F7D\u4E2D..."],
        ["Cursor MCP (~/.cursor/mcp.json)", "cursor", setupInfo?.cursor || "\u52A0\u8F7D\u4E2D..."],
        ["Cursor \u81EA\u52A8\u5199\u5165 Hook (~/.cursor/hooks.json)", "cursor-hooks", setupInfo?.cursor_hooks || "\u52A0\u8F7D\u4E2D..."],
        ["Obsidian Vault \u53CC\u5411\u94FE\u63A5 Markdown \u4ED3\u5E93\uFF08\u53EF\u76F4\u63A5\u7528 Obsidian \u6253\u5F00\uFF09", "vault", setupInfo?.vault_dir || "~/.memoryx/vault"]
      ].map(
        ([title, key, content]) => h(
          "div",
          { className: "mx-bento-card", key: String(key) },
          h(
            "div",
            { className: "mx-card-head" },
            h("span", { className: "mx-card-title" }, String(title)),
            h(
              "button",
              {
                className: "mx-btn secondary",
                onClick: () => void copyText(String(key), String(content))
              },
              copiedKey === key ? "\u5DF2\u590D\u5236" : "\u590D\u5236"
            )
          ),
          h("pre", { className: "mx-pre" }, String(content))
        )
      )
    ) : null
  );
}
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-memory-x: locale");
  ctx.effect(injectStyles, "dsh-memory-x: styles");
  const t = ctx.locale.bind(NS);
  try {
    ctx.slots.inject(
      "main",
      () => ctx.slots.register(
        {
          name: "main",
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ currentCwd: () => resolveCurrentCwd(ctx) })
        },
        MemoryXPanel
      )
    );
    ctx.slots.inject(
      "sidebar.panellist",
      () => ctx.slots.register(
        {
          name: "sidebar.panellist",
          id: PANEL_ID,
          order: 55,
          label: () => t("panel"),
          locale: NS
        },
        MemoryXIcon
      )
    );
  } catch {
  }
  try {
    ctx.slots.inject(
      "conversation.view",
      () => ctx.slots.register(
        {
          name: "conversation.view",
          id: PANEL_ID,
          order: 25,
          locale: NS,
          label: () => t("tab")
        },
        (slotProps) => h(MemoryXPanel, {
          currentCwd: () => slotProps?.session?.header?.cwd ?? slotProps?.cwd ?? resolveCurrentCwd(ctx)
        })
      )
    );
  } catch {
  }
}

      return module.exports
    },
  })
})()
