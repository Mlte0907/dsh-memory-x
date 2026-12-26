export interface MemoryXConfig {
  /** Path to compiled memoryx binary (optional; auto-discovers release/debug/PATH). */
  binaryPath?: string
  /** Loopback port for MemoryX daemon. Default 37890. */
  port?: number
  /** Auto-start local memoryx daemon if not already running. Default true. */
  autoStartDaemon?: boolean
  /** Max wait (ms) on the first system-prompt assembly for L0+L1 brief. Default 800. */
  firstAssemblyBudgetMs?: number
  /** Automatically distill high-signal pitfalls/decisions on turn stop. Default true. */
  autoDistill?: boolean
  /** Automatically re-inject working snapshot after compaction/end. Default true. */
  reinjectAfterCompact?: boolean
  /** Allow memory_code tool to write memories via mem.save(). Default true. */
  codeModeAllowWrite?: boolean
  /** Optional custom MEMORYX_HOME override. */
  memoryxHome?: string
  /** Auto-download prebuilt memoryx binary from GitHub Releases if missing locally. Default true. */
  autoDownloadBinary?: boolean
  /** GitHub repository slug (`owner/repo`) hosting MemoryX release binaries. Default `Mlte0907/dsh-memory-x`. */
  releaseRepo?: string
  /** Skip automatic capture, auto-distill, and ambient recall for child/subagent sessions. Default true. */
  ignoreSubagentSessions?: boolean
  /** Enable background Hippocampus Memory Agent using a DSH-configured LLM. Default false. */
  memoryAgentEnabled?: boolean
  /** DSH LLM provider ID for the Memory Agent (e.g. deepseek-official, pi-ai). */
  memoryAgentProvider?: string
  /** DSH LLM model ID for the Memory Agent. */
  memoryAgentModel?: string
  /** Enforce a daily token budget for the Memory Agent. Default false (unlimited, ideal for free/local models). */
  memoryAgentDailyBudgetEnabled?: boolean
  /** Editable daily token limit (0 also means unlimited). */
  memoryAgentDailyTokenBudget?: number
  /** Automatically run CAS workspace ingest when binding a new project wing. Default true. */
  memoryAgentAutoIngest?: boolean
}

export interface LoggerLike {
  info(msg: string, ...args: unknown[]): void
  warn(msg: string, ...args: unknown[]): void
  debug?(msg: string, ...args: unknown[]): void
  error?(msg: string, ...args: unknown[]): void
}

export interface SystemPromptAssembly {
  variables: Record<string, string>
  sections: Array<{ name: string; text: string; order?: number }>
}

export interface SystemPromptService {
  variable(name: string, provider: () => string): () => void
  section(def: { name: string; order?: number; text: string | (() => string) }): () => void
}

export interface ToolRunContext {
  cwd?: string
  session?: { id?: string; header?: { cwd?: string; parentSession?: string; origin?: string; delegationDepth?: number } }
  agent?: { session?: { id?: string; header?: { cwd?: string; parentSession?: string; origin?: string; delegationDepth?: number } } }
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output?: {
    schema?: Record<string, unknown>
    render?: (args: unknown, value: unknown) => Array<{ type: 'text'; text: string }>
  }
  execute: (args: unknown, exec: ToolRunContext) => Promise<unknown>
}

export interface ToolsService {
  register(def: ToolDefinition): (() => void) | void
}

export interface SessionLike {
  id?: string
  header?: { id?: string; cwd?: string; parentSession?: string; origin?: string; delegationDepth?: number }
}

export interface AgentLike {
  session?: SessionLike
  ctx: CordisContext
}

export interface CordisContext {
  logger: ((scope?: string) => LoggerLike) | LoggerLike
  tools?: ToolsService
  systemPrompt?: SystemPromptService
  get?<T = unknown>(name: string): T | undefined
  inject?(deps: string[], fn: (fiberCtx: CordisContext) => void): unknown
  on(event: string, listener: (...args: any[]) => unknown): () => void
  effect(fn: () => (() => void | Promise<void>) | void, label?: string): () => void
}

export function getLogger(ctx: CordisContext, scope = 'dsh-memory-x'): LoggerLike {
  if (typeof ctx.logger === 'function') {
    try {
      return ctx.logger(scope)
    } catch {
      return ctx.logger as unknown as LoggerLike
    }
  }
  return ctx.logger
}
