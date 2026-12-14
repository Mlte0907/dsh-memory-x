import { readPackageVersion, type MemoryXClient } from './daemon-client.js'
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

export function registerMemoryXApi(
  ctx: CordisContext,
  client: MemoryXClient,
  logger: LoggerLike,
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
      const analytics = await client.getAnalytics()
      return jsonResponse({ ok: true, version: readPackageVersion(), analytics })
    })

    addRoute('/setup', ['GET'], async () => {
      const setup = await client.getSetup()
      return jsonResponse(setup)
    })

    addRoute('/drawer', ['GET'], async (_req, url) => {
      const id = url.searchParams.get('id')?.trim()
      if (!id) return jsonResponse({ ok: false, error: 'id is required' }, 400)
      const drawer = await client.getDrawer(id)
      return jsonResponse({ ok: true, drawer })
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
