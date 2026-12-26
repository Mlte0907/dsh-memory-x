import { readPackageVersion, type MemoryXClient } from './daemon-client.js'
import type { MemoryAgentController } from './memory-agent.js'
import type { CordisContext, LoggerLike } from './types.js'

export const API_BASE = '/api/memoryx'

interface ConnectionFetchRoute {
  path: string
  methods: string[]
  requestBody: 'buffered'
  fetch: (request: Request) => Promise<Response>
}

interface ConnectionServiceLike {
  fetch?: {
    register(route: ConnectionFetchRoute): (() => void) | void
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.text()
  if (!raw.trim()) return {}
  const parsed = JSON.parse(raw) as unknown
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Request body must be a JSON object')
  }
  return parsed as Record<string, unknown>
}

const HALL_LABELS: Array<[string, string]> = [
  ['atlas', '项目全景'],
  ['decisions', '核心决策'],
  ['pitfalls', '踩坑档案'],
  ['golden_cases', '优秀案例'],
  ['profile', '偏好规范'],
  ['episodes', '会话片段'],
]

async function buildFallbackAnalytics(client: MemoryXClient): Promise<Record<string, unknown>> {
  const [stats, wings, memories] = await Promise.all([
    client.getStats(),
    client.getWings(),
    client.getMemories({ limit: 150 }),
  ])
  const today = new Date()
  const heatmap_42d = Array.from({ length: 42 }, (_, idx) => {
    const d = new Date(today.getTime() - (41 - idx) * 86_400_000)
    return {
      date: d.toISOString().slice(0, 10),
      new_memories: 0,
      new_drawers: 0,
      tokens_saved: 0,
    }
  })
  for (const m of memories) {
    const day = typeof m.created_at === 'string' ? m.created_at.slice(0, 10) : ''
    const slot = heatmap_42d.find((d) => d.date === day)
    if (slot) slot.new_memories += 1
  }
  const activeCount = Number(stats.active_memories_count ?? memories.length ?? 0)
  const hallCounts = new Map<string, number>()
  for (const m of memories) {
    const h = String(m.hall ?? '')
    hallCounts.set(h, (hallCounts.get(h) ?? 0) + 1)
  }
  const hall_breakdown = HALL_LABELS.map(([hall, label_zh]) => {
    const count = hallCounts.get(hall) ?? 0
    const percent = activeCount > 0 ? Math.round((count / activeCount) * 1000) / 10 : 0
    return { hall, label_zh, count, percent, total_recalls: 0, avg_strength: 1.0 }
  })
  const wing_breakdown = wings.map((w) => {
    const slug = String(w.slug ?? 'global')
    return {
      slug,
      name: String(w.name ?? slug),
      memories_count: memories.filter((m) => m.wing_slug === slug).length,
      drawers_count: 0,
      tokens_saved: 0,
    }
  })
  const reinforced = memories.filter((m) => Number(m.recall_count ?? 0) > 0).length
  const platCounts = new Map<string, number>()
  for (const m of memories) {
    const h = String(m.source_host ?? 'memoryx').toLowerCase()
    platCounts.set(h, (platCounts.get(h) ?? 0) + 1)
  }
  const platform_breakdown = [...platCounts.entries()].map(([host, count]) => ({
    host,
    label: host,
    memories_count: count,
    drawers_count: 0,
    percent: activeCount > 0 ? Math.round((count / activeCount) * 1000) / 10 : 0,
  }))
  return {
    stats,
    daily_7d: heatmap_42d.slice(-7),
    heatmap_42d,
    hall_breakdown,
    wing_breakdown,
    top_keywords: [],
    recent_tunnels: [],
    health: {
      active_fresh: Math.max(0, activeCount - reinforced),
      active_reinforced: reinforced,
      superseded: Number(stats.superseded_memories_count ?? 0),
      archived: Number(stats.archived_memories_count ?? 0),
    },
    platform_breakdown,
  }
}

export function registerMemoryXApi(
  ctx: CordisContext,
  client: MemoryXClient,
  logger: LoggerLike,
  agentCtrl?: MemoryAgentController,
): void {
  const attach = (targetCtx: CordisContext) => {
    const connection = targetCtx.get?.<ConnectionServiceLike>('connection')
    const fetchSvc = connection?.fetch
    if (!fetchSvc || typeof fetchSvc.register !== 'function') return

    const disposers: Array<() => void> = []
    const addRoute = (
      subPath: string,
      methods: string[],
      handler: (request: Request, url: URL) => Promise<Response>,
    ) => {
      const dispose = fetchSvc.register({
        path: `${API_BASE}${subPath}`,
        methods,
        requestBody: 'buffered',
        fetch: async (request: Request) => {
          try {
            const url = new URL(request.url, 'http://localhost')
            return await handler(request, url)
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err)
            return jsonResponse({ ok: false, error: message }, 500)
          }
        },
      })
      if (typeof dispose === 'function') {
        disposers.push(dispose)
      }
    }

    addRoute('/status', ['GET'], async () => {
      const healthy = await client.ensureReady(2000)
      if (!healthy) {
        return jsonResponse({
          ok: false,
          version: readPackageVersion(),
          daemonUrl: client.getUrl(),
          error: 'MemoryX daemon is not running yet',
          stats: null,
          wings: [],
        })
      }
      const [stats, wings] = await Promise.all([client.getStats(), client.getWings()])
      return jsonResponse({
        ok: true,
        version: readPackageVersion(),
        daemonUrl: client.getUrl(),
        stats,
        wings,
      })
    })

    addRoute('/brief', ['GET'], async (_req, url) => {
      const wing = url.searchParams.get('wing') || undefined
      const cwd = url.searchParams.get('cwd') || undefined
      const brief = await client.getBrief(cwd, wing, 2500)
      if (!brief) {
        return jsonResponse({ ok: false, error: 'Failed to load MemoryX brief' }, 502)
      }
      return jsonResponse({ ok: true, ...brief })
    })

    addRoute('/memories', ['GET'], async (_req, url) => {
      const wing = url.searchParams.get('wing') || undefined
      const hall = url.searchParams.get('hall') || undefined
      const status = url.searchParams.get('status') || undefined
      const limitRaw = url.searchParams.get('limit')
      const limit = limitRaw ? Number(limitRaw) : 80
      const items = await client.getMemories({
        wing,
        hall,
        status,
        limit: Number.isFinite(limit) ? limit : 80,
      })
      return jsonResponse({ ok: true, items })
    })

    addRoute('/recall', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const query = String(body.query ?? '').trim()
      if (!query) return jsonResponse({ ok: false, error: 'query is required' }, 400)
      const res = await client.recall({
        query,
        wing_slug: typeof body.wing_slug === 'string' ? body.wing_slug : undefined,
        cwd: typeof body.cwd === 'string' ? body.cwd : undefined,
        hall: typeof body.hall === 'string' ? body.hall : undefined,
        limit: typeof body.limit === 'number' ? body.limit : 10,
        include_superseded: body.include_superseded === true,
      })
      return jsonResponse(res)
    })

    addRoute('/save', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const hall = String(body.hall ?? '').trim()
      const title = String(body.title ?? '').trim()
      const summary = String(body.summary ?? '').trim()
      if (!hall || !title || !summary) {
        return jsonResponse({ ok: false, error: 'hall, title, and summary are required' }, 400)
      }
      const keywords = Array.isArray(body.keywords)
        ? body.keywords.map(String).filter(Boolean)
        : typeof body.keywords === 'string'
          ? body.keywords
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined
      const card = await client.save({
        wing_slug: typeof body.wing_slug === 'string' ? body.wing_slug : undefined,
        cwd: typeof body.cwd === 'string' ? body.cwd : undefined,
        room_slug: typeof body.room_slug === 'string' ? body.room_slug : undefined,
        hall,
        title,
        summary,
        body: typeof body.body === 'string' ? body.body : undefined,
        keywords,
        cause: typeof body.cause === 'string' ? body.cause : undefined,
        outcome: typeof body.outcome === 'string' ? body.outcome : undefined,
        prevention: typeof body.prevention === 'string' ? body.prevention : undefined,
        supersedes_id: typeof body.supersedes_id === 'string' ? body.supersedes_id : undefined,
        source_host: 'dsh-ui',
      })
      return jsonResponse({ ok: true, card })
    })

    addRoute('/code', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const script = String(body.script ?? '').trim()
      if (!script) return jsonResponse({ ok: false, error: 'script is required' }, 400)
      const res = await client.runCode({
        script,
        wing_slug: typeof body.wing_slug === 'string' ? body.wing_slug : undefined,
        cwd: typeof body.cwd === 'string' ? body.cwd : undefined,
        allow_write: body.allow_write === true,
      })
      return jsonResponse(res)
    })

    addRoute('/evolve', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const wingSlug = typeof body.wing_slug === 'string' ? body.wing_slug : undefined
      const report = await client.evolve(wingSlug)
      return jsonResponse({ ok: true, report })
    })

    addRoute('/analytics', ['GET'], async () => {
      const healthy = await client.ensureReady(2000)
      if (!healthy) {
        return jsonResponse({ ok: false, error: 'MemoryX daemon is not running yet' }, 502)
      }
      try {
        const analytics = await client.getAnalytics()
        return jsonResponse({ ok: true, version: readPackageVersion(), analytics })
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('HTTP 404')) {
          const analytics = await buildFallbackAnalytics(client)
          return jsonResponse({ ok: true, version: readPackageVersion(), analytics })
        }
        throw err
      }
    })

    addRoute('/setup', ['GET'], async () => {
      try {
        const setup = await client.getSetup()
        return jsonResponse(setup)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('HTTP 404')) {
          const fallbackBin = '~/.memoryx/bin/memoryx-linux-x64'
          return jsonResponse({
            ok: true,
            binary_path: fallbackBin,
            vault_dir: '~/.memoryx/vault',
            claude_code: `claude mcp add memoryx -e MEMORYX_SOURCE_HOST=claude-code -- "${fallbackBin}" mcp --host claude-code --cwd .`,
            cursor: JSON.stringify({ mcpServers: { memoryx: { command: fallbackBin, args: ['mcp', '--host', 'cursor'], env: { MEMORYX_SOURCE_HOST: 'cursor' } } } }, null, 2),
            antigravity: JSON.stringify({ mcpServers: { memoryx: { command: fallbackBin, args: ['mcp', '--host', 'antigravity'], env: { MEMORYX_SOURCE_HOST: 'antigravity' } } } }, null, 2),
            antigravity_config_path: '~/.gemini/config/mcp_config.json',
            antigravity_hooks: JSON.stringify(
              {
                'memoryx-auto-brain': {
                  enabled: true,
                  SessionStart: [{ type: 'command', command: `"${fallbackBin}" hook antigravity-start`, timeout: 5 }],
                  Stop: [{ type: 'command', command: `"${fallbackBin}" hook antigravity-stop`, timeout: 10 }],
                },
              },
              null,
              2,
            ),
            claude_code_hooks: JSON.stringify(
              {
                hooks: {
                  SessionStart: [{ hooks: [{ type: 'command', command: `"${fallbackBin}" hook claude-start` }] }],
                  Stop: [{ hooks: [{ type: 'command', command: `"${fallbackBin}" hook claude-stop` }] }],
                  PreCompact: [{ hooks: [{ type: 'command', command: `"${fallbackBin}" hook claude-pre-compact` }] }],
                },
              },
              null,
              2,
            ),
            cursor_hooks: JSON.stringify(
              {
                version: 1,
                hooks: {
                  stop: [{ command: `"${fallbackBin}" hook cursor-stop` }],
                },
              },
              null,
              2,
            ),
          })
        }
        throw err
      }
    })

    addRoute('/drawer', ['GET'], async (_req, url) => {
      const id = url.searchParams.get('id')?.trim()
      if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
      const drawer = await client.getDrawer(id)
      return jsonResponse({ ok: true, drawer })
    })

    addRoute('/graph', ['GET'], async (_req, url) => {
      const wing = url.searchParams.get('wing') || undefined
      const host = url.searchParams.get('host') || undefined
      const limitRaw = url.searchParams.get('limit')
      const limit = limitRaw ? Number(limitRaw) : 140
      const includeArchived = url.searchParams.get('include_archived') === 'true'
      try {
        const res = await client.getGraph({
          wing,
          host,
          include_archived: includeArchived,
          limit: Number.isFinite(limit) ? limit : 140,
        })
        return jsonResponse(res)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('HTTP 404')) {
          return jsonResponse({
            ok: true,
            graph: { nodes: [], edges: [], wings: [], platforms: [] },
          })
        }
        throw err
      }
    })

    addRoute('/note', ['GET'], async (_req, url) => {
      const id = url.searchParams.get('id')?.trim()
      if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
      const res = await client.getNote(id)
      return jsonResponse(res)
    })

    addRoute('/memory/archive', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const id = String(body.id ?? '').trim()
      if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
      const res = await client.archiveMemory(id)
      return jsonResponse(res)
    })

    addRoute('/memory/delete', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const id = String(body.id ?? '').trim()
      if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
      const res = await client.deleteMemory(id)
      return jsonResponse(res)
    })

    addRoute('/lint', ['GET'], async (_req, url) => {
      const wing = url.searchParams.get('wing') || undefined
      const fix = url.searchParams.get('fix') === 'true'
      try {
        const report = await client.getLint({ wing, fix })
        return jsonResponse({ ok: true, report })
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('HTTP 404')) {
          return jsonResponse({ ok: false, error: 'Upgrade MemoryX daemon binary to enable lint' }, 501)
        }
        throw err
      }
    })

    addRoute('/lint/fix', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const wing = typeof body.wing_slug === 'string' ? body.wing_slug : undefined
      const report = await client.fixLint(wing)
      return jsonResponse({ ok: true, report })
    })

    addRoute('/ingest', ['POST'], async (request) => {
      const body = await parseJsonBody(request)
      const cwd = String(body.cwd ?? '').trim()
      if (!cwd) return jsonResponse({ ok: false, error: 'cwd is required' }, 400)
      const wing = typeof body.wing_slug === 'string' ? body.wing_slug : undefined
      const force = body.force === true
      const report = await client.ingestWorkspace(cwd, wing, force)
      return jsonResponse({ ok: Boolean(report), report })
    })

    addRoute('/agent/config', ['GET'], async () => {
      if (!agentCtrl) {
        return jsonResponse({ ok: false, error: 'Memory agent controller unavailable' }, 503)
      }
      const status = await agentCtrl.getStatus()
      return jsonResponse({ ok: true, ...status })
    })

    addRoute('/agent/config', ['POST'], async (request) => {
      if (!agentCtrl) {
        return jsonResponse({ ok: false, error: 'Memory agent controller unavailable' }, 503)
      }
      const body = await parseJsonBody(request)
      const patch: Record<string, unknown> = {}
      if (typeof body.enabled === 'boolean') patch.enabled = body.enabled
      if (typeof body.provider === 'string') patch.provider = body.provider
      if (typeof body.model === 'string') patch.model = body.model
      if (typeof body.dailyBudgetEnabled === 'boolean') patch.dailyBudgetEnabled = body.dailyBudgetEnabled
      if (body.dailyTokenBudget !== undefined) {
        const n = Number(body.dailyTokenBudget)
        if (!Number.isFinite(n) || n < 0) {
          return jsonResponse({ ok: false, error: 'dailyTokenBudget must be a non-negative number' }, 400)
        }
        patch.dailyTokenBudget = Math.floor(n)
      }
      if (typeof body.autoIngest === 'boolean') patch.autoIngest = body.autoIngest
      agentCtrl.updateConfig(patch)
      const status = await agentCtrl.getStatus()
      return jsonResponse({ ok: true, ...status })
    })

    addRoute('/agent/run', ['POST'], async (request) => {
      if (!agentCtrl) {
        return jsonResponse({ ok: false, error: 'Memory agent controller unavailable' }, 503)
      }
      const body = await parseJsonBody(request)
      const wing = typeof body.wing_slug === 'string' ? body.wing_slug : undefined
      const result = await agentCtrl.runSleepCycle(wing)
      return jsonResponse({ ...result })
    })

    targetCtx.effect(() => () => {
      for (const d of disposers) {
        try {
          d()
        } catch {
          // ignore
        }
      }
    }, 'dsh-memory-x: dispose api routes')

    logger.info(`[dsh-memory-x] mounted embedded UI proxy routes under ${API_BASE}/*`)
  }

  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection'], attach)
  } else {
    attach(ctx)
  }
}
