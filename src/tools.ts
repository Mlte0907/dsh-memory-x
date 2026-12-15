import type { MemoryXClient } from './daemon-client.js'
import type { MemoryXConfig, ToolDefinition, ToolRunContext } from './types.js'

const CODE_MODE_DTS_COMPACT = `declare const mem: {
  search(query: string, opts?: { wing?: string; room?: string; hall?: "atlas"|"decisions"|"pitfalls"|"golden_cases"|"profile"|"episodes"; limit?: number; include_global?: boolean; include_superseded?: boolean }): Array<{ id: string; wing_slug: string; hall: string; source_host: string; title: string; summary: string; body: string; cause?: string; outcome?: string; prevention?: string; drawer_id?: string; score: number }>;
  brief(wing?: string): { wing_slug: string; brief_markdown: string; est_tokens: number };
  drawer(id: string, maxChars?: number): { id: string; source_host: string; content: string; truncated: boolean } | null;
  tunnels(memoryId: string): Array<{ from_memory_id: string; to_memory_id: string; relation: string; note?: string }>;
  timeline(opts?: { wing?: string; hall?: string; limit?: number }): Array<{ id: string; hall: string; source_host: string; title: string; summary: string; updated_at: string }>;
  wings(): Array<{ slug: string; name: string }>;
  stats(): { active_memories_count: number; drawers_count: number; est_tokens_saved: number };
  save(input: { hall: string; title: string; summary: string; body?: string; wing?: string; room?: string; source_host?: string; cause?: string; outcome?: string; prevention?: string; supersedes_id?: string }): { id: string; wing_slug: string; source_host: string; title: string };
};`

function resolveExecCwd(exec: ToolRunContext): string | undefined {
  return exec?.cwd ?? exec?.session?.header?.cwd ?? exec?.agent?.session?.header?.cwd
}

function resolveSessionId(exec: ToolRunContext): string | undefined {
  return exec?.session?.id ?? exec?.agent?.session?.id
}

function isSubagentExec(exec: ToolRunContext): boolean {
  const parent = exec?.session?.header?.parentSession ?? exec?.agent?.session?.header?.parentSession
  return typeof parent === 'string' && parent.trim().length > 0
}

export function buildMemoryTools(client: MemoryXClient, config: MemoryXConfig): ToolDefinition[] {
  const recallTool: ToolDefinition = {
    name: 'memory_recall',
    description:
      'Search MemoryX Palace (pitfalls, golden cases, architectural decisions, project atlas, preferences) using hybrid BM25 + vector RRF + temporal weighting.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'Search query (Chinese, English, or code identifiers).' },
        wing: { type: 'string', description: 'Optional project wing slug (defaults to current workspace + global).' },
        hall: {
          type: 'string',
          enum: ['atlas', 'decisions', 'pitfalls', 'golden_cases', 'profile', 'episodes'],
        },
        limit: { type: 'integer', minimum: 1, maximum: 20, default: 5 },
        include_superseded: { type: 'boolean', default: false },
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          count: { type: 'integer' },
          hits: { type: 'array' },
        },
      },
      render: (_args, value) => {
        const res = value as {
          count?: number
          hits?: Array<{
            score?: number
            memory?: {
              id?: string
              wing_slug?: string
              hall?: string
              source_host?: string
              title?: string
              summary?: string
              cause?: string | null
              prevention?: string | null
              drawer_id?: string | null
            }
          }>
        }
        const hits = res?.hits ?? []
        if (hits.length === 0) {
          return [{ type: 'text', text: 'MemoryX: no matching memories found.' }]
        }
        const lines = [`MemoryX recalled ${hits.length} item(s):`]
        for (const h of hits) {
          const m = h.memory ?? {}
          lines.push(
            `- [${m.id ?? '?'} | ${m.wing_slug ?? '?'}:${m.hall ?? '?'} | via ${m.source_host ?? 'dsh'} | score=${Number(h.score ?? 0).toFixed(2)}] **${m.title ?? ''}**: ${m.summary ?? ''}`,
          )
          if (m.cause) lines.push(`  Cause: ${m.cause}`)
          if (m.prevention) lines.push(`  Prevention: ${m.prevention}`)
          if (m.drawer_id) lines.push(`  Drawer: ${m.drawer_id}`)
        }
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      const a = (args ?? {}) as Record<string, unknown>
      return client.recall({
        query: String(a.query ?? ''),
        wing_slug: typeof a.wing === 'string' ? a.wing : undefined,
        cwd: resolveExecCwd(exec),
        hall: typeof a.hall === 'string' ? a.hall : undefined,
        limit: typeof a.limit === 'number' ? a.limit : 5,
        include_superseded: typeof a.include_superseded === 'boolean' ? a.include_superseded : false,
        session_id: resolveSessionId(exec),
      })
    },
  }

  const writeTool: ToolDefinition = {
    name: 'memory_write',
    description:
      'Persist a curated pitfall, golden case, architectural decision, atlas note, or preference into MemoryX Palace. Supports bi-temporal replacement via supersedes_id.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['hall', 'title', 'summary'],
      properties: {
        hall: {
          type: 'string',
          enum: ['atlas', 'decisions', 'pitfalls', 'golden_cases', 'profile'],
        },
        title: { type: 'string', description: 'Concise title (<= 80 chars).' },
        summary: { type: 'string', description: 'Core rule or takeaway.' },
        body: { type: 'string' },
        wing: { type: 'string', description: "Target wing (default current project; 'global' for cross-project)." },
        room: { type: 'string', description: 'Sub-topic/module room.' },
        keywords: { type: 'array', items: { type: 'string' } },
        cause: { type: 'string' },
        outcome: { type: 'string' },
        prevention: { type: 'string' },
        supersedes_id: { type: 'string', description: 'Older memory ID replaced by this card.' },
      },
    },
    output: {
      schema: { type: 'object' },
      render: (_args, value) => {
        const card = value as { id?: string; wing_slug?: string; hall?: string; source_host?: string; title?: string }
        return [
          {
            type: 'text',
            text: `MemoryX saved [${card?.id ?? '?'}] (via ${card?.source_host ?? 'dsh'}) to ${card?.wing_slug ?? '?'}/${card?.hall ?? '?'}: ${card?.title ?? ''}`,
          },
        ]
      },
    },
    async execute(args, exec) {
      const a = (args ?? {}) as Record<string, unknown>
      return client.save({
        wing_slug: typeof a.wing === 'string' ? a.wing : undefined,
        cwd: resolveExecCwd(exec),
        room_slug: typeof a.room === 'string' ? a.room : undefined,
        hall: String(a.hall ?? 'decisions'),
        title: String(a.title ?? ''),
        summary: String(a.summary ?? ''),
        body: typeof a.body === 'string' ? a.body : undefined,
        keywords: Array.isArray(a.keywords) ? a.keywords.map(String) : undefined,
        cause: typeof a.cause === 'string' ? a.cause : undefined,
        outcome: typeof a.outcome === 'string' ? a.outcome : undefined,
        prevention: typeof a.prevention === 'string' ? a.prevention : undefined,
        supersedes_id: typeof a.supersedes_id === 'string' ? a.supersedes_id : undefined,
        session_id: resolveSessionId(exec),
        source_host: 'dsh',
      })
    },
  }

  const codeTool: ToolDefinition = {
    name: 'memory_code',
    description: `Execute a short sandboxed JS snippet against the MemoryX \`mem\` SDK for multi-hop recall, drawer inspection, tunnel traversal, and token-efficient filtering without polluting context.\n\n${CODE_MODE_DTS_COMPACT}`,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['script'],
      properties: {
        script: { type: 'string', description: 'JavaScript body returning JSON-serializable result.' },
        wing: { type: 'string', description: 'Optional default wing.' },
        allow_write: { type: 'boolean', default: false },
      },
    },
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [
        { type: 'text', text: JSON.stringify(value, null, 2) },
      ],
    },
    async execute(args, exec) {
      const a = (args ?? {}) as Record<string, unknown>
      const allowWrite =
        (config.codeModeAllowWrite ?? true) &&
        a.allow_write === true &&
        !((config.ignoreSubagentSessions ?? true) && isSubagentExec(exec))
      return client.runCode({
        script: String(a.script ?? ''),
        wing_slug: typeof a.wing === 'string' ? a.wing : undefined,
        cwd: resolveExecCwd(exec),
        allow_write: allowWrite,
      })
    },
  }

  return [recallTool, writeTool, codeTool]
}
