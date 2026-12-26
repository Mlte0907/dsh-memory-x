import type { MemoryXClient } from './daemon-client.js'
import type { MemoryAgentController } from './memory-agent.js'
import type { RecallController } from './recall-hook.js'
import type { CordisContext, LoggerLike, MemoryXConfig, SessionLike } from './types.js'

interface PendingTurn {
  cwd?: string
  userChunks: string[]
  assistantChunks: string[]
}

const SKIPPED_BLOCK_TYPES = new Set([
  'reasoning',
  'thinking',
  'thought',
  'redacted_thinking',
  'tool_use',
  'tool_result',
  'tool-call',
  'tool-result',
])

function extractTextFromEventData(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  const d = data as Record<string, unknown>
  if (typeof d.text === 'string') return d.text
  if (typeof d.content === 'string') return d.content
  if (Array.isArray(d.content)) {
    return d.content
      .map((item) => {
        if (!item || typeof item !== 'object') return ''
        const blk = item as { type?: unknown; text?: unknown }
        if (typeof blk.type === 'string' && SKIPPED_BLOCK_TYPES.has(blk.type.toLowerCase())) {
          return ''
        }
        if (blk.type === undefined || blk.type === 'text' || blk.type === 'output_text' || blk.type === 'input_text') {
          return typeof blk.text === 'string' ? blk.text : ''
        }
        return ''
      })
      .filter(Boolean)
      .join('\n')
  }
  if (d.message && typeof d.message === 'object') {
    return extractTextFromEventData(d.message)
  }
  return ''
}

/**
 * Extract readable text from DSH 0.4 `compaction/summary` payloads, where
 * `summary` is a `ContentBlock[]` rather than a plain string
 * (app.asar/dsh/node_modules/@deepseek-ai/dsh-compaction/src/types.ts:48-51).
 * Reasoning/tool blocks are skipped to avoid polluting checkpoint drawers.
 */
function extractTextFromSummaryBlocks(blocks: unknown[]): string {
  return blocks
    .map((item) => {
      if (!item || typeof item !== 'object') return ''
      const blk = item as { type?: unknown; text?: unknown }
      if (typeof blk.type === 'string' && SKIPPED_BLOCK_TYPES.has(blk.type.toLowerCase())) {
        return ''
      }
      if (blk.type === undefined || blk.type === 'text' || blk.type === 'output_text' || blk.type === 'input_text') {
        return typeof blk.text === 'string' ? blk.text : ''
      }
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

function isSyntheticSystemText(text: string): boolean {
  const trimmed = text.trim()
  return (
    trimmed.startsWith('<system-reminder>') ||
    trimmed.startsWith('The user changed the approval policy') ||
    trimmed.startsWith('TeamsX message from member ') ||
    trimmed.startsWith('[TeamsX]')
  )
}

/**
 * DSH 0.4 session classification: `parentSession` alone does NOT mark a
 * subagent (it is also set for side conversations, rewind children and legacy
 * forks); use `origin === 'subagent'` or `delegationDepth > 0`
 * (app.asar/dsh/node_modules/@deepseek-ai/dsh-session/src/types.ts:114-140).
 * Fall back to the legacy parentSession check when both new fields are absent
 * so older persisted sessions keep their previous behavior.
 */
export function isSubagentHeader(header?: {
  parentSession?: string
  origin?: string
  delegationDepth?: number
}): boolean {
  if (header?.origin !== undefined || typeof header?.delegationDepth === 'number') {
    return header.origin === 'subagent' || (typeof header.delegationDepth === 'number' && header.delegationDepth > 0)
  }
  const parent = header?.parentSession
  return typeof parent === 'string' && parent.trim().length > 0
}

function isSubagentSession(session?: SessionLike): boolean {
  return isSubagentHeader(session?.header)
}

export function installLifecycleHook(
  ctx: CordisContext,
  client: MemoryXClient,
  recallCtrl: RecallController,
  config: MemoryXConfig,
  logger: LoggerLike,
  agentCtrl?: MemoryAgentController,
): void {
  const buffers = new Map<string, PendingTurn>()
  const inflight = new Set<Promise<void>>()

  const track = (p: Promise<void>) => {
    inflight.add(p)
    p.finally(() => inflight.delete(p))
  }

  const getBuf = (sessionId: string, cwd?: string): PendingTurn => {
    let b = buffers.get(sessionId)
    if (!b) {
      b = { cwd, userChunks: [], assistantChunks: [] }
      buffers.set(sessionId, b)
    } else if (cwd && !b.cwd) {
      b.cwd = cwd
    }
    return b
  }

  const flushTurn = (sessionId: string, distill: boolean) => {
    const b = buffers.get(sessionId)
    if (!b) return
    const userText = b.userChunks.join('\n').trim()
    const assistantText = b.assistantChunks.join('\n').trim()
    b.userChunks = []
    b.assistantChunks = []
    if (!userText && !assistantText) return
    const turnCwd = b.cwd

    track(
      client
        .capture({
          session_id: sessionId,
          cwd: turnCwd,
          user_text: userText || undefined,
          assistant_text: assistantText || undefined,
          distill,
        })
        .then(() => {
          if (distill && agentCtrl) {
            agentCtrl.maybeAutoIngest(turnCwd)
            agentCtrl.notifyTurnCaptured()
          }
        })
        .catch((err) => {
          logger.debug?.(`[dsh-memory-x] capture failed: ${String(err)}`)
        }),
    )
  }

  ctx.on(
    'session/event',
    (
      session: SessionLike,
      event: {
        type?: string
        data?: {
          error?: unknown
          role?: string
          summary?: string
          source?: { kind?: string }
          message?: { role?: string }
        }
      },
    ) => {
      if ((config.ignoreSubagentSessions ?? true) && isSubagentSession(session)) return
      const sid = String(session?.id ?? session?.header?.id ?? '')
      if (!sid || !event?.type) return
      const cwd = session?.header?.cwd
      const t = event.type

      if (t === 'compaction/start' || t === 'compaction/summary') {
        flushTurn(sid, true)
        const data = event.data as Record<string, unknown> | undefined
        const summaryText =
          Array.isArray(data?.summary)
            ? extractTextFromSummaryBlocks(data.summary)
            : typeof data?.summary === 'string'
              ? data.summary
              : extractTextFromEventData(event.data)
        track(
          client
            .compactStart({
              session_id: sid,
              cwd,
              summary_text: summaryText || undefined,
            })
            .catch((err) => {
              logger.debug?.(`[dsh-memory-x] compactStart failed: ${String(err)}`)
            }),
        )
        return
      }

      if (t === 'compaction/end') {
        const err = event.data?.error
        if (
          (config.reinjectAfterCompact ?? true) &&
          (err === undefined || err === null || err === '')
        ) {
          track(recallCtrl.refreshForCompaction(sid, cwd))
        }
        return
      }

      if (
        t.includes('reasoning') ||
        t.includes('thinking') ||
        t.includes('thought') ||
        t.includes('tool') ||
        t.includes('delta') ||
        t.includes('chunk') ||
        t.includes('stream')
      ) {
        return
      }

      const role =
        event.data?.role ??
        event.data?.message?.role ??
        (t.includes('user') ? 'user' : t.includes('assistant') ? 'assistant' : undefined)
      if (!role || (role !== 'user' && role !== 'assistant')) return

      if (role === 'user') {
        const srcKind = event.data?.source?.kind
        if (typeof srcKind === 'string' && srcKind !== 'user') {
          return
        }
      }

      const text = extractTextFromEventData(event.data).trim()
      if (!text || isSyntheticSystemText(text)) return
      const buf = getBuf(sid, cwd)
      if (role === 'user') {
        buf.userChunks.push(text)
        if (text.length >= 4) {
          track(recallCtrl.updateAmbientRecall(sid, text, cwd))
        }
      } else if (role === 'assistant') {
        buf.assistantChunks.push(text)
      }
    },
  )

  ctx.on('agent/turn-stopping', (payload: { agent?: { session?: SessionLike } }) => {
    const session = payload?.agent?.session
    if ((config.ignoreSubagentSessions ?? true) && isSubagentSession(session)) return
    const sid = String(session?.id ?? session?.header?.id ?? '')
    if (!sid) return
    flushTurn(sid, config.autoDistill ?? true)
  })

  ctx.on('session/disposed', (session: SessionLike) => {
    const sid = String(session?.id ?? session?.header?.id ?? '')
    if ((config.ignoreSubagentSessions ?? true) && isSubagentSession(session)) {
      if (sid) buffers.delete(sid)
      return
    }
    if (!sid) return
    flushTurn(sid, config.autoDistill ?? true)
    buffers.delete(sid)
  })

  ctx.effect(() => async () => {
    for (const sid of [...buffers.keys()]) {
      flushTurn(sid, false)
    }
    if (inflight.size > 0) {
      await Promise.race([
        Promise.allSettled([...inflight]),
        new Promise((r) => setTimeout(r, 1500)),
      ])
    }
  })
}
