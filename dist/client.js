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
  tab: "\u8BB0\u5FC6\u4E2D\u67A2",
  title: "MemoryX \u8BB0\u5FC6\u4E2D\u67A2",
  refresh: "\u5237\u65B0",
  evolve: "\u81EA\u8FDB\u5316\u6574\u7406",
  evolving: "\u6574\u7406\u4E2D...",
  wingLabel: "\u9879\u76EE\u5BAB\u6BBF (Wing)",
  subBrief: "L1 \u7B80\u62A5",
  subPalace: "\u8BB0\u5FC6\u5BAB\u6BBF",
  subSearch: "\u68C0\u7D22 / Code Mode",
  subWrite: "\u5199\u5165\u8BB0\u5FC6",
  allHalls: "\u5168\u90E8\u5C55\u5385",
  searchBtn: "\u6DF7\u5408\u68C0\u7D22",
  codeBtn: "\u8FD0\u884C Code Mode",
  saveBtn: "\u5199\u5165\u8BB0\u5FC6\u5BAB\u6BBF",
  saving: "\u5199\u5165\u4E2D...",
  copyBrief: "\u590D\u5236\u7B80\u62A5",
  copied: "\u5DF2\u590D\u5236"
};
var en = {
  panel: "MemoryX",
  tab: "MemoryX",
  title: "MemoryX Brain Console",
  refresh: "Refresh",
  evolve: "Evolve & Sync",
  evolving: "Evolving...",
  wingLabel: "Wing",
  subBrief: "L1 Brief",
  subPalace: "Palace",
  subSearch: "Recall / Code Mode",
  subWrite: "Write",
  allHalls: "All Halls",
  searchBtn: "Hybrid Recall",
  codeBtn: "Run Code Mode",
  saveBtn: "Save Memory",
  saving: "Saving...",
  copyBrief: "Copy Brief",
  copied: "Copied"
};
var PANEL_CSS = `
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
function MemoryXPanel(props) {
  const [status, setStatus] = useState(null);
  const [selectedWing, setSelectedWing] = useState("");
  const [brief, setBrief] = useState(null);
  const [memories, setMemories] = useState([]);
  const [hallFilter, setHallFilter] = useState("");
  const [subTab, setSubTab] = useState("brief");
  const [loading, setLoading] = useState(false);
  const [evolving, setEvolving] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [codeText, setCodeText] = useState(
    'const hits = mem.search("Cordis", { limit: 5 });\nreturn hits.map(h => ({ id: h.id, hall: h.hall, title: h.title, score: Number(h.score.toFixed(2)) }));'
  );
  const [playgroundOut, setPlaygroundOut] = useState("");
  const [writeHall, setWriteHall] = useState("pitfalls");
  const [writeRoom, setWriteRoom] = useState("general");
  const [writeTitle, setWriteTitle] = useState("");
  const [writeSummary, setWriteSummary] = useState("");
  const [writeCause, setWriteCause] = useState("");
  const [writePrevention, setWritePrevention] = useState("");
  const [writeKeywords, setWriteKeywords] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const activeCwd = props.currentCwd?.();
  const loadAll = useCallback(
    async (explicitWing) => {
      setLoading(true);
      setError("");
      try {
        const st = await fetchJson(`${BASE}/status`);
        setStatus(st);
        if (st?.ok === false && st?.error) {
          setError(st.error);
          setLoading(false);
          return;
        }
        const briefUrl = new URLSearchParams();
        const targetWing = explicitWing !== void 0 ? explicitWing : selectedWing;
        if (targetWing) briefUrl.set("wing", targetWing);
        else if (activeCwd) briefUrl.set("cwd", activeCwd);
        const b = await fetchJson(`${BASE}/brief?${briefUrl.toString()}`);
        setBrief(b);
        const resolvedWing = targetWing || b.wing_slug || "global";
        if (!targetWing && resolvedWing) setSelectedWing(resolvedWing);
        const memQ = new URLSearchParams({ limit: "80" });
        if (resolvedWing) memQ.set("wing", resolvedWing);
        if (hallFilter) memQ.set("hall", hallFilter);
        const m = await fetchJson(`${BASE}/memories?${memQ.toString()}`);
        setMemories(Array.isArray(m?.items) ? m.items : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [activeCwd, hallFilter, selectedWing]
  );
  useEffect(() => {
    void loadAll();
  }, [hallFilter]);
  const onWingChange = (nextWing) => {
    setSelectedWing(nextWing);
    void loadAll(nextWing);
  };
  const onEvolve = async () => {
    setEvolving(true);
    setError("");
    try {
      const res = await fetchJson(`${BASE}/evolve`, {
        method: "POST",
        body: JSON.stringify({ wing_slug: selectedWing || void 0 })
      });
      setPlaygroundOut(JSON.stringify(res.report, null, 2));
      await loadAll(selectedWing);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setEvolving(false);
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
          limit: 8
        })
      });
      setPlaygroundOut(JSON.stringify(res, null, 2));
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
      setPlaygroundOut(JSON.stringify(res, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  const onSaveMemory = async () => {
    if (!writeTitle.trim() || !writeSummary.trim()) return;
    setSaving(true);
    setSaveNotice("");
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
      setSaveNotice(`\u5DF2\u4FDD\u5B58 [${res?.card?.id ?? "ok"}]`);
      await loadAll(selectedWing);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };
  const onCopyBrief = async () => {
    const text = brief?.combined || brief?.brief_markdown || "";
    if (!text) return;
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
    }
  };
  const stats = status?.stats;
  const wings = Array.isArray(status?.wings) ? status.wings : [];
  return h(
    "div",
    { className: "mx-root" },
    h(
      "div",
      { className: "mx-head" },
      h(
        "div",
        { className: "mx-title-row" },
        h("h2", { className: "mx-title" }, "\u{1F9E0} MemoryX \u8BB0\u5FC6\u4E2D\u67A2"),
        status?.version ? h("span", { className: "mx-badge" }, `v${status.version}`) : null,
        brief?.wing_slug ? h("span", { className: "mx-muted" }, `\u5F53\u524D Wing: ${brief.wing_slug}`) : null
      ),
      h(
        "div",
        { className: "mx-row" },
        wings.length > 0 ? h(
          "select",
          {
            className: "mx-select",
            value: selectedWing || brief?.wing_slug || "global",
            onChange: (e) => onWingChange(e.target.value)
          },
          wings.map((w) => h("option", { key: w.slug, value: w.slug }, `${w.name} (${w.slug})`))
        ) : null,
        h(
          "button",
          {
            className: "mx-btn secondary",
            disabled: loading,
            onClick: () => void loadAll(selectedWing)
          },
          loading ? "\u52A0\u8F7D\u4E2D..." : zh.refresh
        ),
        h(
          "button",
          { className: "mx-btn", disabled: evolving, onClick: () => void onEvolve() },
          evolving ? zh.evolving : zh.evolve
        )
      )
    ),
    error ? h("div", { className: "mx-err", style: { marginTop: 10 } }, error) : null,
    stats ? h(
      "div",
      { className: "mx-stats" },
      [
        ["\u6D3B\u8DC3\u8BB0\u5FC6\u5361\u7247", stats.active_memories_count],
        ["L3 \u539F\u6587\u62BD\u5C49", stats.drawers_count],
        ["\u8DE8\u9879\u76EE\u96A7\u9053", stats.tunnels_count],
        ["\u5DF2\u66FF\u4EE3\u65E7\u51B3\u7B56", stats.superseded_memories_count],
        ["\u7D2F\u8BA1\u53EC\u56DE\u5F3A\u5316", stats.total_recalls],
        ["\u4F30\u7B97\u8282\u7701 Tokens", Number(stats.est_tokens_saved ?? 0).toLocaleString()]
      ].map(
        ([label, val]) => h(
          "div",
          { className: "mx-stat-card", key: String(label) },
          h("div", { className: "mx-stat-label" }, String(label)),
          h("div", { className: "mx-stat-val" }, String(val ?? 0))
        )
      )
    ) : null,
    h(
      "div",
      { className: "mx-tabs" },
      [
        ["brief", zh.subBrief],
        ["palace", `${zh.subPalace} (${memories.length})`],
        ["search", zh.subSearch],
        ["write", zh.subWrite]
      ].map(
        ([id, label]) => h(
          "button",
          {
            key: id,
            className: `mx-tab ${subTab === id ? "active" : ""}`,
            onClick: () => setSubTab(id)
          },
          label
        )
      )
    ),
    subTab === "brief" ? h(
      "div",
      null,
      h(
        "div",
        { className: "mx-row", style: { justifyContent: "space-between", marginBottom: 8 } },
        h(
          "span",
          { className: "mx-muted" },
          `L0+L1 \u51B7\u542F\u52A8\u7B80\u62A5 \xB7 \u7EA6 ${brief?.est_tokens ?? 0} tokens\uFF08\u5207\u5DE5\u5177/\u65B0\u4F1A\u8BDD\u514D\u8C03\u7814\uFF09`
        ),
        h(
          "button",
          { className: "mx-btn secondary", onClick: () => void onCopyBrief() },
          copied ? zh.copied : zh.copyBrief
        )
      ),
      h("pre", { className: "mx-pre" }, brief?.combined || "\u6682\u65E0\u7B80\u62A5\u5185\u5BB9")
    ) : null,
    subTab === "palace" ? h(
      "div",
      null,
      h(
        "div",
        { className: "mx-row", style: { marginBottom: 10 } },
        h(
          "select",
          {
            className: "mx-select",
            value: hallFilter,
            onChange: (e) => setHallFilter(e.target.value)
          },
          h("option", { value: "" }, "\u5168\u90E8\u5C55\u5385 (All Halls)"),
          h("option", { value: "pitfalls" }, "pitfalls \xB7 \u8E29\u5751\u6863\u6848"),
          h("option", { value: "golden_cases" }, "golden_cases \xB7 \u4F18\u79C0\u6848\u4F8B"),
          h("option", { value: "decisions" }, "decisions \xB7 \u6838\u5FC3\u51B3\u7B56"),
          h("option", { value: "atlas" }, "atlas \xB7 \u9879\u76EE\u5168\u666F"),
          h("option", { value: "profile" }, "profile \xB7 \u504F\u597D\u89C4\u8303"),
          h("option", { value: "episodes" }, "episodes \xB7 \u4F1A\u8BDD\u7247\u6BB5")
        )
      ),
      memories.length === 0 ? h("div", { className: "mx-muted" }, "\u5F53\u524D\u4F5C\u7528\u57DF\u6682\u65E0\u8BB0\u5FC6\u5361\u7247\u3002") : memories.map(
        (m) => h(
          "div",
          { className: "mx-card", key: m.id },
          h(
            "div",
            { className: "mx-row", style: { marginBottom: 4 } },
            h("span", { className: `mx-hall mx-hall-${m.hall}` }, m.hall),
            h("strong", null, m.title),
            h(
              "span",
              { className: "mx-muted" },
              `[${m.room_slug}] \u53EC\u56DE ${m.recall_count} \xB7 \u5F3A\u5EA6 ${Number(m.strength ?? 1).toFixed(2)}`
            )
          ),
          h("div", null, m.summary),
          m.cause ? h("div", { className: "mx-muted", style: { marginTop: 4 } }, `\u6839\u56E0\uFF1A${m.cause}`) : null,
          m.prevention ? h("div", { className: "mx-muted", style: { marginTop: 2 } }, `\u907F\u5751\u89C4\u5219\uFF1A${m.prevention}`) : null
        )
      )
    ) : null,
    subTab === "search" ? h(
      "div",
      null,
      h(
        "div",
        { className: "mx-row", style: { marginBottom: 8 } },
        h("input", {
          className: "mx-input",
          style: { flex: 1, minWidth: 200 },
          placeholder: "\u8F93\u5165\u4E2D\u82F1\u6587\u5173\u952E\u8BCD\u6216\u4EE3\u7801\u6807\u8BC6\u7B26\uFF08\u5982 Cordis / React#185\uFF09...",
          value: queryText,
          onChange: (e) => setQueryText(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") void onRecall();
          }
        }),
        h("button", { className: "mx-btn secondary", onClick: () => void onRecall() }, zh.searchBtn)
      ),
      h("textarea", {
        className: "mx-textarea",
        rows: 5,
        value: codeText,
        onChange: (e) => setCodeText(e.target.value)
      }),
      h(
        "div",
        { className: "mx-row", style: { margin: "8px 0" } },
        h("button", { className: "mx-btn", onClick: () => void onRunCode() }, zh.codeBtn),
        h("span", { className: "mx-muted" }, "\u5728\u7EAF Rust Boa \u6C99\u7BB1\u4E2D\u6267\u884C mem.* \u591A\u8DF3\u67E5\u8BE2\uFF0C\u4E0D\u6C61\u67D3\u5BF9\u8BDD\u4E0A\u4E0B\u6587")
      ),
      playgroundOut ? h("pre", { className: "mx-pre" }, playgroundOut) : null
    ) : null,
    subTab === "write" ? h(
      "div",
      { className: "mx-form" },
      h(
        "div",
        { className: "mx-row" },
        h(
          "select",
          {
            className: "mx-select",
            value: writeHall,
            onChange: (e) => setWriteHall(e.target.value)
          },
          h("option", { value: "pitfalls" }, "pitfalls \xB7 \u8E29\u5751\u6863\u6848"),
          h("option", { value: "golden_cases" }, "golden_cases \xB7 \u4F18\u79C0\u6848\u4F8B"),
          h("option", { value: "decisions" }, "decisions \xB7 \u6838\u5FC3\u51B3\u7B56"),
          h("option", { value: "atlas" }, "atlas \xB7 \u9879\u76EE\u5168\u666F"),
          h("option", { value: "profile" }, "profile \xB7 \u504F\u597D\u89C4\u8303")
        ),
        h("input", {
          className: "mx-input",
          placeholder: "Room \u6A21\u5757\u540D\uFF08\u9ED8\u8BA4 general\uFF09",
          value: writeRoom,
          onChange: (e) => setWriteRoom(e.target.value)
        })
      ),
      h("input", {
        className: "mx-input",
        placeholder: "\u6807\u9898\uFF08\u5FC5\u586B\uFF0C\u5EFA\u8BAE 40 \u5B57\u4EE5\u5185\uFF09",
        value: writeTitle,
        onChange: (e) => setWriteTitle(e.target.value)
      }),
      h("textarea", {
        className: "mx-textarea",
        rows: 3,
        placeholder: "\u6838\u5FC3\u7ED3\u8BBA / \u7ECF\u9A8C\u603B\u7ED3\uFF08\u5FC5\u586B\uFF09",
        value: writeSummary,
        onChange: (e) => setWriteSummary(e.target.value)
      }),
      h("input", {
        className: "mx-input",
        placeholder: "\u6839\u56E0 cause\uFF08\u53EF\u9009\uFF0C\u8E29\u5751/\u51B3\u7B56\u5EFA\u8BAE\u586B\uFF09",
        value: writeCause,
        onChange: (e) => setWriteCause(e.target.value)
      }),
      h("input", {
        className: "mx-input",
        placeholder: "\u907F\u5751\u89C4\u5219 prevention\uFF08\u53EF\u9009\uFF09",
        value: writePrevention,
        onChange: (e) => setWritePrevention(e.target.value)
      }),
      h("input", {
        className: "mx-input",
        placeholder: "\u5173\u952E\u8BCD\uFF08\u82F1\u6587\u9017\u53F7\u5206\u9694\uFF0C\u5982 cordis,sqlite,cache\uFF09",
        value: writeKeywords,
        onChange: (e) => setWriteKeywords(e.target.value)
      }),
      h(
        "div",
        { className: "mx-row" },
        h(
          "button",
          { className: "mx-btn", disabled: saving, onClick: () => void onSaveMemory() },
          saving ? zh.saving : zh.saveBtn
        ),
        saveNotice ? h("span", { className: "mx-muted" }, saveNotice) : null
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
