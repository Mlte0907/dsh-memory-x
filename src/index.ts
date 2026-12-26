import z from '@deepseek-ai/schemastery'
import { registerMemoryXApi } from './api-routes.js'
import { MemoryXClient } from './daemon-client.js'
import { installLifecycleHook } from './lifecycle-hook.js'
import { MemoryAgentController } from './memory-agent.js'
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
  memoryAgentEnabled: z
    .boolean()
    .description('Enable background Hippocampus Memory Agent using a DSH-configured LLM for semantic distillation, conflict resolution, and L1 brief compilation.')
    .default(false),
  memoryAgentProvider: z
    .string()
    .description('DSH LLM provider ID for the Memory Agent (e.g. deepseek-official, pi-ai).')
    .default(''),
  memoryAgentModel: z
    .string()
    .description('DSH LLM model ID for the Memory Agent.')
    .default(''),
  memoryAgentDailyBudgetEnabled: z
    .boolean()
    .description('Enforce a daily token budget cap for the Memory Agent. Leave false (unlimited) for free or local models.')
    .default(false),
  memoryAgentDailyTokenBudget: z
    .number()
    .min(0)
    .description('Editable daily token limit for the Memory Agent (only enforced when budget toggle is on and > 0).')
    .default(0),
  memoryAgentAutoIngest: z
    .boolean()
    .description('Automatically run lightweight CAS cold-start ingestion of README/ARCHITECTURE/ADRs for new project wings.')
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
  const agentCtrl = new MemoryAgentController(ctx, client, config, logger)
  installLifecycleHook(ctx, client, recallCtrl, config, logger, agentCtrl)
  registerMemoryXApi(ctx, client, logger, agentCtrl)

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
    agentCtrl.dispose()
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
export { isSubagentHeader } from './lifecycle-hook.js'
export { buildMemoryTools } from './tools.js'
export { MemoryAgentController, listDshModelCatalog } from './memory-agent.js'
export {
  checkBudgetAllowance,
  loadAgentConfig,
  loadAgentUsage,
  recordAgentUsage,
  saveAgentConfig,
} from './agent-config.js'
