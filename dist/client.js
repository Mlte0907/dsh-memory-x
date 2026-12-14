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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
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
function MemoryXPanel(props) {
  const [view, setView] = useState("overview");
  const [analytics, setAnalytics] = useState(null);
  const [version, setVersion] = useState("");
  const [selectedWing, setSelectedWing] = useState("");
  const [brief, setBrief] = useState(null);
  const [memories, setMemories] = useState([]);
  const [hallFilter, setHallFilter] = useState("");
  const [memSearch, setMemSearch] = useState("");
  const [selectedCardId, setSelectedCardId] = useState("");
  const [drawerCache, setDrawerCache] = useState({});
  const [showWriteBox, setShowWriteBox] = useState(false);
  const [setupInfo, setSetupInfo] = useState(null);
  const [barMetric, setBarMetric] = useState("tokens");
  const [heatMetric, setHeatMetric] = useState("activity");
  const [loading, setLoading] = useState(false);
  const [evolving, setEvolving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [queryText, setQueryText] = useState("");
  const [recallHits, setRecallHits] = useState(null);
  const [codeText, setCodeText] = useState(
    'const hits = mem.search("Cordis", { limit: 6 });\nreturn hits.map(h => ({ id: h.id, hall: h.hall, title: h.title, score: Number(h.score.toFixed(2)) }));'
  );
  const [codeOut, setCodeOut] = useState("");
  const [writeHall, setWriteHall] = useState("pitfalls");
  const [writeRoom, setWriteRoom] = useState("general");
  const [writeTitle, setWriteTitle] = useState("");
  const [writeSummary, setWriteSummary] = useState("");
  const [writeCause, setWriteCause] = useState("");
  const [writePrevention, setWritePrevention] = useState("");
  const [writeKeywords, setWriteKeywords] = useState("");
  const [saving, setSaving] = useState(false);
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
  useEffect(() => {
    void loadAll();
  }, [hallFilter]);
  useEffect(() => {
    if (view === "setup" && !setupInfo) {
      fetchJson(`${BASE}/setup`).then((res) => setSetupInfo(res)).catch(() => {
      });
    }
  }, [view, setupInfo]);
  const onWingSelect = (wing, jumpToPalace = false) => {
    setSelectedWing(wing);
    if (jumpToPalace) setView("palace");
    void loadAll(wing);
  };
  const onEvolve = async () => {
    setEvolving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetchJson(`${BASE}/evolve`, {
        method: "POST",
        body: JSON.stringify({ wing_slug: selectedWing || void 0 })
      });
      const r = res.report || {};
      setNotice(
        `\u81EA\u8FDB\u5316\u5B8C\u6210\uFF1A\u5408\u5E76 ${r.merged_duplicates ?? 0} \xB7 \u66FF\u4EE3 ${r.superseded_conflicts ?? 0} \xB7 \u8DE8\u9879\u76EE\u664B\u5347 ${r.promoted_global ?? 0} \xB7 \u540C\u6B65 Vault ${r.vault_files_written ?? 0} \u6587\u4EF6`
      );
      await loadAll(selectedWing);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setEvolving(false);
    }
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
  const onDeleteOrArchive = async (id, kind) => {
    setError("");
    try {
      await fetchJson(`${BASE}/memory/${kind}`, {
        method: "POST",
        body: JSON.stringify({ id })
      });
      setNotice(kind === "delete" ? `\u5DF2\u5F7B\u5E95\u5220\u9664 ${id}` : `\u5DF2\u5F52\u6863 ${id}`);
      await loadAll(selectedWing);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const onSaveMemory = async () => {
    if (!writeTitle.trim() || !writeSummary.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetchJson(`${BASE}/save`, {
        method: "POST",
        body: JSON.stringify({
          wing_slug: selectedWing || void 0,
          cwd: activeCwd,
          room_slug: writeRoom || "general",
          hall: writeHall,
          title: writeTitle,
          summary: writeSummary,
          cause: writeCause || void 0,
          prevention: writePrevention || void 0,
          keywords: writeKeywords || void 0
        })
      });
      setWriteTitle("");
      setWriteSummary("");
      setWriteCause("");
      setWritePrevention("");
      setWriteKeywords("");
      setShowWriteBox(false);
      setSelectedCardId(res?.card?.id || "");
      setNotice(`\u5DF2\u5199\u5165 [${res?.card?.id ?? "ok"}]`);
      await loadAll(selectedWing);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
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
  const filteredMemories = memories.filter((m) => {
    if (!memSearch.trim()) return true;
    const q = memSearch.toLowerCase();
    return String(m.title || "").toLowerCase().includes(q) || String(m.summary || "").toLowerCase().includes(q) || Array.isArray(m.keywords) && m.keywords.some((k) => k.toLowerCase().includes(q));
  });
  const activeCard = filteredMemories.find((m) => m.id === selectedCardId) || filteredMemories[0] || null;
  return h(
    "div",
    { className: "mx-root" },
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
            ["palace", `\u8BB0\u5FC6\u5BAB\u6BBF (${memories.length})`],
            ["brief", "L1 \u7B80\u62A5"],
            ["search", "\u68C0\u7D22 & Code Mode"],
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
          "button",
          { className: "mx-btn", disabled: evolving, onClick: () => void onEvolve() },
          evolving ? "\u6574\u7406\u4E2D..." : "\u81EA\u8FDB\u5316\u6574\u7406"
        )
      )
    ),
    error ? h("div", { className: "mx-err" }, error) : null,
    notice ? h(
      "div",
      {
        className: "mx-bento-card",
        style: { marginBottom: 12, padding: "8px 12px", borderColor: "rgba(52,211,153,0.4)" }
      },
      h("span", { style: { fontSize: 12, color: "#34d399" } }, notice)
    ) : null,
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
          )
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
            "\u5F53\u591A\u4E2A\u9879\u76EE\u51FA\u73B0\u76F8\u4F3C\u8E29\u5751\u6216\u65B0\u51B3\u7B56\u66FF\u4EE3\u65E7\u51B3\u7B56\u65F6\uFF0C\u70B9\u51FB\u300C\u81EA\u8FDB\u5316\u6574\u7406\u300D\u5C06\u81EA\u52A8\u5EFA\u7ACB\u8DE8\u9879\u76EE\u96A7\u9053\u3002"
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
    // VIEW 2: Master-Detail Palace Explorer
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
          h("input", {
            className: "mx-input",
            placeholder: "\u7B5B\u9009\u6807\u9898 / \u5173\u952E\u8BCD...",
            value: memSearch,
            onChange: (e) => setMemSearch(e.target.value)
          })
        ),
        h(
          "button",
          { className: "mx-btn", onClick: () => setShowWriteBox(!showWriteBox) },
          showWriteBox ? "\u6536\u8D77\u5F55\u5165" : "+ \u5199\u5165\u65B0\u8BB0\u5FC6"
        )
      ),
      showWriteBox ? h(
        "div",
        { className: "mx-bento-card", style: { marginBottom: 12 } },
        h(
          "div",
          { className: "mx-row", style: { marginBottom: 8 } },
          h(
            "select",
            { className: "mx-select", value: writeHall, onChange: (e) => setWriteHall(e.target.value) },
            Object.entries(HALL_META).filter(([k]) => k !== "episodes").map(([k, v]) => h("option", { key: k, value: k }, `${k} \xB7 ${v.label}`))
          ),
          h("input", {
            className: "mx-input",
            placeholder: "Room \u6A21\u5757\uFF08\u9ED8\u8BA4 general\uFF09",
            value: writeRoom,
            onChange: (e) => setWriteRoom(e.target.value)
          }),
          h("input", {
            className: "mx-input",
            style: { flex: 1, minWidth: 200 },
            placeholder: "\u6807\u9898\uFF08\u5FC5\u586B\uFF09",
            value: writeTitle,
            onChange: (e) => setWriteTitle(e.target.value)
          })
        ),
        h("textarea", {
          className: "mx-textarea",
          rows: 2,
          placeholder: "\u6838\u5FC3\u7ECF\u9A8C / \u907F\u5751\u7ED3\u8BBA / \u51B3\u7B56\u5185\u5BB9\uFF08\u5FC5\u586B\uFF09",
          value: writeSummary,
          onChange: (e) => setWriteSummary(e.target.value)
        }),
        h(
          "div",
          { className: "mx-row", style: { marginTop: 8 } },
          h("input", {
            className: "mx-input",
            style: { flex: 1 },
            placeholder: "\u6839\u56E0 cause\uFF08\u53EF\u9009\uFF09",
            value: writeCause,
            onChange: (e) => setWriteCause(e.target.value)
          }),
          h("input", {
            className: "mx-input",
            style: { flex: 1 },
            placeholder: "\u9632\u590D\u53D1\u89C4\u5219 prevention\uFF08\u53EF\u9009\uFF09",
            value: writePrevention,
            onChange: (e) => setWritePrevention(e.target.value)
          }),
          h("input", {
            className: "mx-input",
            placeholder: "\u5173\u952E\u8BCD\uFF08\u9017\u53F7\u5206\u9694\uFF09",
            value: writeKeywords,
            onChange: (e) => setWriteKeywords(e.target.value)
          }),
          h(
            "button",
            { className: "mx-btn", disabled: saving, onClick: () => void onSaveMemory() },
            saving ? "\u4FDD\u5B58\u4E2D..." : "\u4FDD\u5B58\u5361\u7247"
          )
        )
      ) : null,
      h(
        "div",
        { className: "mx-palace-grid" },
        h(
          "div",
          null,
          filteredMemories.length === 0 ? h("div", { className: "mx-bento-card mx-muted" }, "\u5F53\u524D\u8FC7\u6EE4\u6761\u4EF6\u4E0B\u6682\u65E0\u8BB0\u5FC6\u5361\u7247\u3002") : filteredMemories.map((m) => {
            const meta = HALL_META[m.hall] || { label: m.hall, color: "#94a3b8" };
            const isSel = activeCard?.id === m.id;
            return h(
              "div",
              {
                key: m.id,
                className: `mx-list-item ${isSel ? "selected" : ""}`,
                onClick: () => setSelectedCardId(m.id)
              },
              h(
                "div",
                { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 4 } },
                h(
                  "span",
                  { className: "mx-hall-tag", style: { background: `${meta.color}22`, color: meta.color } },
                  meta.label
                ),
                h("span", { className: "mx-muted" }, `${m.room_slug} \xB7 \u53EC\u56DE ${m.recall_count}`)
              ),
              h("div", { style: { fontWeight: 600, marginBottom: 3 } }, m.title),
              h("div", { className: "mx-muted" }, String(m.summary || "").slice(0, 110))
            );
          })
        ),
        activeCard ? h(
          "div",
          { className: "mx-bento-card" },
          h(
            "div",
            { className: "mx-card-head" },
            h(
              "div",
              null,
              h("div", { style: { fontSize: 15, fontWeight: 700 } }, activeCard.title),
              h(
                "div",
                { className: "mx-card-sub" },
                `${activeCard.id} \xB7 Wing=${activeCard.wing_slug} \xB7 Room=${activeCard.room_slug} \xB7 \u5F3A\u5EA6=${Number(activeCard.strength ?? 1).toFixed(2)}`
              )
            ),
            h(
              "div",
              { className: "mx-row" },
              h(
                "button",
                { className: "mx-btn secondary", onClick: () => void onDeleteOrArchive(activeCard.id, "archive") },
                "\u5F52\u6863"
              ),
              h(
                "button",
                { className: "mx-btn danger", onClick: () => void onDeleteOrArchive(activeCard.id, "delete") },
                "\u5220\u9664"
              )
            )
          ),
          h("div", { style: { marginBottom: 10 } }, activeCard.summary),
          activeCard.body && activeCard.body !== activeCard.summary ? h("pre", { className: "mx-pre", style: { marginBottom: 10 } }, activeCard.body) : null,
          activeCard.cause ? h("div", { style: { marginBottom: 6 } }, h("strong", null, "\u6839\u56E0\uFF1A"), activeCard.cause) : null,
          activeCard.outcome ? h("div", { style: { marginBottom: 6 } }, h("strong", null, "\u7ED3\u679C\uFF1A"), activeCard.outcome) : null,
          activeCard.prevention ? h("div", { style: { marginBottom: 8 } }, h("strong", null, "\u907F\u5751\u89C4\u5219\uFF1A"), activeCard.prevention) : null,
          Array.isArray(activeCard.keywords) && activeCard.keywords.length > 0 ? h(
            "div",
            { className: "mx-row", style: { marginBottom: 10 } },
            activeCard.keywords.map((k) => h("span", { className: "mx-pill", key: k }, `#${k}`))
          ) : null,
          activeCard.drawer_id ? h(
            "div",
            { style: { borderTop: "1px solid rgba(127,127,127,0.2)", paddingTop: 10, marginTop: 6 } },
            h(
              "div",
              { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 6 } },
              h("span", { className: "mx-muted" }, `L3 \u539F\u6587\u8BC1\u636E\u62BD\u5C49: ${activeCard.drawer_id}`),
              !drawerCache[activeCard.drawer_id] ? h(
                "button",
                {
                  className: "mx-btn secondary",
                  onClick: () => void onLoadDrawer(activeCard.drawer_id)
                },
                "\u5C55\u5F00\u539F\u6587\u8BC1\u636E"
              ) : null
            ),
            drawerCache[activeCard.drawer_id] ? h("pre", { className: "mx-pre" }, drawerCache[activeCard.drawer_id].content) : null
          ) : null
        ) : h("div", { className: "mx-bento-card mx-muted" }, "\u5DE6\u4FA7\u9009\u62E9\u4E00\u5F20\u8BB0\u5FC6\u5361\u7247\u5373\u53EF\u67E5\u770B\u56E0\u679C\u8BE6\u60C5\u3001\u539F\u6587\u8BC1\u636E\u4E0E\u7BA1\u7406\u64CD\u4F5C\u3002")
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
    // VIEW 5: Multi-Host MCP Setup
    view === "setup" ? h(
      "div",
      { className: "mx-bento-mid" },
      [
        ["Claude Code (CLI \u4E00\u6B65\u63A5\u5165)", "claude", setupInfo?.claude_code || "\u52A0\u8F7D\u4E2D..."],
        ["Cursor (~/.cursor/mcp.json)", "cursor", setupInfo?.cursor || "\u52A0\u8F7D\u4E2D..."],
        ["Antigravity MCP \u914D\u7F6E", "antigravity", setupInfo?.antigravity || "\u52A0\u8F7D\u4E2D..."],
        ["Obsidian Markdown \u77E5\u8BC6\u5E93\u76EE\u5F55", "vault", setupInfo?.vault_dir || "~/.memoryx/vault"]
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
