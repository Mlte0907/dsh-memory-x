import z from '@deepseek-ai/schemastery'
import { registerMemoryXApi } from './api-routes.js'
import { MemoryXClient } from './daemon-client.js'
import { installLifecycleHook } from './lifecycle-hook.js'
import { installRecallHook } from './recall-hook.js'
import { buildMemoryTools } from './tools.js'
import { getLogger, type CordisContext, type MemoryXConfig } from './types.js'

export const name = 'dsh-memory-x'
export const inject = ['tools', 'systemPrompt'] as const

export const Config = z.object({
  binaryPath: z
    .string()
    .description('Optional explicit path to the compiled memoryx binary.')
    .default(''),
  port: z
    .number()
    .min(1024)
    .max(65535)
    .description('Loopback HTTP port for MemoryX brain daemon.')
    .default(37890),
  autoStartDaemon: z
    .boolean()
    .description('Auto-spawn local memoryx daemon when not already running.')
    .default(true),
  firstAssemblyBudgetMs: z
    .number()
    .min(0)
    .max(5000)
    .description('Bounded wait (ms) on turn 1 system-prompt assembly for L0+L1 brief.')
    .default(800),
  autoDistill: z
    .boolean()
    .description('Heuristically distill high-signal pitfalls/decisions on turn stop.')
    .default(true),
  reinjectAfterCompact: z
    .boolean()
    .description('Re-inject L1 brief + working memory snapshot right after compaction.')
    .default(true),
  codeModeAllowWrite: z
    .boolean()
    .description('Allow memory_code tool to write memories when allow_write=true.')
    .default(true),
  memoryxHome: z
    .string()
    .description('Optional override for MemoryX data directory (default ~/.memoryx).')
    .default(''),
  autoDownloadBinary: z
    .boolean()
    .description('Auto-download prebuilt memoryx binary from GitHub Releases if missing locally.')
    .default(true),
  releaseRepo: z
    .string()
    .description('GitHub repository hosting MemoryX release assets.')
    .default('Mlte0907/dsh-memory-x'),
  ignoreSubagentSessions: z
    .boolean()
    .description('Skip automatic turn capture, auto-distill, and ambient recall for child/subagent sessions (e.g. TeamsX workers) to prevent memory pollution.')
    .default(true),
})

export function apply(ctx: CordisContext, rawConfig: MemoryXConfig = {}): void {
  const logger = getLogger(ctx)
  const config: MemoryXConfig = {
    ...rawConfig,
    binaryPath: rawConfig.binaryPath?.trim() || undefined,
    memoryxHome: rawConfig.memoryxHome?.trim() || undefined,
    releaseRepo: rawConfig.releaseRepo?.trim() || undefined,
  }

  const client = new MemoryXClient(config, logger)
  // Warm up daemon asynchronously without blocking plugin load.
  void client.ensureReady(2500)

  const recallCtrl = installRecallHook(ctx, client, config, logger)
  installLifecycleHook(ctx, client, recallCtrl, config, logger)
  registerMemoryXApi(ctx, client, logger)

  // Register 3 native tools (`memory_recall`, `memory_write`, `memory_code`) via injected ctx.tools.
  const toolDisposers: Array<() => void> = []
  const toolsSvc = ctx.get?.<typeof ctx.tools>('tools') ?? ctx.tools
  if (toolsSvc) {
    const defs = buildMemoryTools(client, config)
    for (const def of defs) {
      try {
        const dispose = toolsSvc.register(def)
        if (typeof dispose === 'function') {
          toolDisposers.push(dispose)
        }
      } catch (err) {
        logger.warn(
          `[dsh-memory-x] failed to register tool ${def.name}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }
    logger.info(`[dsh-memory-x] registered ${defs.length} MemoryX tools (recall, write, code)`)
  } else {
    logger.warn('[dsh-memory-x] tools service unavailable; MemoryX tools were not registered')
  }

  ctx.effect(() => async () => {
    for (const d of toolDisposers) {
      try {
        d()
      } catch {
        // ignore
      }
    }
    await client.dispose()
  }, 'dsh-memory-x: dispose tools and daemon')
}

export {
  MemoryXClient,
  findExistingMemoryxBinary,
  findLegacyCachedBinary,
  findVersionedOrLocalBinary,
  platformAssetName,
  resolveMemoryxBinary,
  versionedAssetName,
} from './daemon-client.js'
export { API_BASE, registerMemoryXApi } from './api-routes.js'
export { SECTION_NAME, VARIABLE_NAME, SECTION_TEXT } from './recall-hook.js'
export { buildMemoryTools } from './tools.js'
