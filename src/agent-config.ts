import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { MemoryXConfig } from './types.js'

export interface AgentRuntimeConfig {
  enabled: boolean
  provider: string
  model: string
  /** Whether a daily token cap is enforced. Default false (unlimited — ideal for free/local models). */
  dailyBudgetEnabled: boolean
  /** Editable daily token cap (0 also means unlimited). */
  dailyTokenBudget: number
  /** Automatically run CAS workspace ingest on first bind of a new project wing. */
  autoIngest: boolean
}

export interface AgentUsageLedger {
  date: string
  promptTokens: number
  completionTokens: number
  totalTokens: number
  callsCount: number
  lastRunAt?: string
  lastError?: string
}

export interface BudgetStatus {
  allowed: boolean
  unlimited: boolean
  usedTokens: number
  limitTokens: number
  remainingTokens: number | null
  reason?: string
}

export function resolveHomeDir(config: MemoryXConfig): string {
  const custom = config.memoryxHome?.trim() || process.env.MEMORYX_HOME?.trim()
  if (custom) return path.resolve(custom)
  return path.join(os.homedir(), '.memoryx')
}

function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath)
  mkdirSync(dir, { recursive: true })
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8')
  renameSync(tmpPath, filePath)
}

export function agentConfigPath(homeDir: string): string {
  return path.join(homeDir, 'agent-config.json')
}

export function agentUsagePath(homeDir: string): string {
  return path.join(homeDir, 'agent-usage.json')
}

export function defaultAgentConfig(pluginConfig: MemoryXConfig = {}): AgentRuntimeConfig {
  const budgetVal = Number(pluginConfig.memoryAgentDailyTokenBudget ?? 0)
  return {
    enabled: pluginConfig.memoryAgentEnabled === true,
    provider: (pluginConfig.memoryAgentProvider ?? '').trim(),
    model: (pluginConfig.memoryAgentModel ?? '').trim(),
    dailyBudgetEnabled: pluginConfig.memoryAgentDailyBudgetEnabled === true,
    dailyTokenBudget: Number.isFinite(budgetVal) && budgetVal > 0 ? Math.floor(budgetVal) : 0,
    autoIngest: pluginConfig.memoryAgentAutoIngest ?? true,
  }
}

export function loadAgentConfig(homeDir: string, pluginConfig: MemoryXConfig = {}): AgentRuntimeConfig {
  const base = defaultAgentConfig(pluginConfig)
  const filePath = agentConfigPath(homeDir)
  if (!existsSync(filePath)) return base
  try {
    const raw = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<AgentRuntimeConfig>
    const budgetNum = Number(raw.dailyTokenBudget ?? base.dailyTokenBudget)
    return {
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
      provider: typeof raw.provider === 'string' ? raw.provider.trim() : base.provider,
      model: typeof raw.model === 'string' ? raw.model.trim() : base.model,
      dailyBudgetEnabled:
        typeof raw.dailyBudgetEnabled === 'boolean' ? raw.dailyBudgetEnabled : base.dailyBudgetEnabled,
      dailyTokenBudget:
        Number.isFinite(budgetNum) && budgetNum >= 0 ? Math.floor(budgetNum) : base.dailyTokenBudget,
      autoIngest: typeof raw.autoIngest === 'boolean' ? raw.autoIngest : base.autoIngest,
    }
  } catch {
    return base
  }
}

export function saveAgentConfig(
  homeDir: string,
  patch: Partial<AgentRuntimeConfig>,
  pluginConfig: MemoryXConfig = {},
): AgentRuntimeConfig {
  const current = loadAgentConfig(homeDir, pluginConfig)
  const nextBudget =
    patch.dailyTokenBudget !== undefined ? Number(patch.dailyTokenBudget) : current.dailyTokenBudget
  const merged: AgentRuntimeConfig = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
    provider: typeof patch.provider === 'string' ? patch.provider.trim() : current.provider,
    model: typeof patch.model === 'string' ? patch.model.trim() : current.model,
    dailyBudgetEnabled:
      typeof patch.dailyBudgetEnabled === 'boolean'
        ? patch.dailyBudgetEnabled
        : current.dailyBudgetEnabled,
    dailyTokenBudget:
      Number.isFinite(nextBudget) && nextBudget >= 0 ? Math.floor(nextBudget) : current.dailyTokenBudget,
    autoIngest: typeof patch.autoIngest === 'boolean' ? patch.autoIngest : current.autoIngest,
  }
  atomicWriteJson(agentConfigPath(homeDir), merged)
  return merged
}

export function loadAgentUsage(homeDir: string, now = new Date()): AgentUsageLedger {
  const today = todayKey(now)
  const filePath = agentUsagePath(homeDir)
  if (!existsSync(filePath)) {
    return { date: today, promptTokens: 0, completionTokens: 0, totalTokens: 0, callsCount: 0 }
  }
  try {
    const raw = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<AgentUsageLedger>
    if (raw.date !== today) {
      return { date: today, promptTokens: 0, completionTokens: 0, totalTokens: 0, callsCount: 0 }
    }
    const promptTokens = Math.max(0, Math.floor(Number(raw.promptTokens ?? 0) || 0))
    const completionTokens = Math.max(0, Math.floor(Number(raw.completionTokens ?? 0) || 0))
    return {
      date: today,
      promptTokens,
      completionTokens,
      totalTokens: Math.max(promptTokens + completionTokens, Math.floor(Number(raw.totalTokens ?? 0) || 0)),
      callsCount: Math.max(0, Math.floor(Number(raw.callsCount ?? 0) || 0)),
      lastRunAt: typeof raw.lastRunAt === 'string' ? raw.lastRunAt : undefined,
      lastError: typeof raw.lastError === 'string' ? raw.lastError : undefined,
    }
  } catch {
    return { date: today, promptTokens: 0, completionTokens: 0, totalTokens: 0, callsCount: 0 }
  }
}

export function recordAgentUsage(
  homeDir: string,
  delta: { promptTokens: number; completionTokens: number; error?: string },
  now = new Date(),
): AgentUsageLedger {
  const cur = loadAgentUsage(homeDir, now)
  const p = Math.max(0, Math.floor(delta.promptTokens))
  const c = Math.max(0, Math.floor(delta.completionTokens))
  const next: AgentUsageLedger = {
    date: cur.date,
    promptTokens: cur.promptTokens + p,
    completionTokens: cur.completionTokens + c,
    totalTokens: cur.totalTokens + p + c,
    callsCount: cur.callsCount + 1,
    lastRunAt: now.toISOString(),
    lastError: delta.error,
  }
  atomicWriteJson(agentUsagePath(homeDir), next)
  return next
}

export function checkBudgetAllowance(
  cfg: AgentRuntimeConfig,
  usage: AgentUsageLedger,
): BudgetStatus {
  const unlimited = !cfg.dailyBudgetEnabled || cfg.dailyTokenBudget <= 0
  if (unlimited) {
    return {
      allowed: true,
      unlimited: true,
      usedTokens: usage.totalTokens,
      limitTokens: 0,
      remainingTokens: null,
    }
  }
  const remaining = Math.max(0, cfg.dailyTokenBudget - usage.totalTokens)
  if (usage.totalTokens >= cfg.dailyTokenBudget) {
    return {
      allowed: false,
      unlimited: false,
      usedTokens: usage.totalTokens,
      limitTokens: cfg.dailyTokenBudget,
      remainingTokens: 0,
      reason: `daily token budget reached (${usage.totalTokens}/${cfg.dailyTokenBudget})`,
    }
  }
  return {
    allowed: true,
    unlimited: false,
    usedTokens: usage.totalTokens,
    limitTokens: cfg.dailyTokenBudget,
    remainingTokens: remaining,
  }
}

export function estimateTokensApprox(text: string): number {
  let cjk = 0
  let ascii = 0
  for (const ch of text) {
    if (ch.codePointAt(0)! >= 0x2e80) cjk += 1
    else ascii += 1
  }
  return Math.ceil(cjk / 1.15 + ascii / 3.8)
}
