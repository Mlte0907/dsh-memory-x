import { spawn, type ChildProcess } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { LoggerLike, MemoryXConfig } from './types.js'

const DEFAULT_RELEASE_REPO = 'Mlte0907/dsh-memory-x'

export interface BriefResponse {
  wing_slug: string
  brief_markdown: string
  combined: string
  est_tokens: number
}

export interface RecallResponse {
  ok: boolean
  count: number
  hits: Array<{
    score: number
    memory: {
      id: string
      wing_slug: string
      room_slug: string
      hall: string
      title: string
      summary: string
      source_host?: string
      cause?: string | null
      outcome?: string | null
      prevention?: string | null
      drawer_id?: string | null
      status: string
    }
  }>
}

export interface CodeModeResponse {
  ok: boolean
  value: unknown
  logs: string[]
  truncated: boolean
  elapsed_ms: number
}

export interface CompactSnapshotResponse {
  ok: boolean
  wing_slug: string
  snapshot_markdown: string
  est_tokens: number
}

export function readPackageVersion(): string {
  try {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const pkgPath = path.resolve(here, '..', 'package.json')
    const parsed = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: unknown }
    if (typeof parsed.version === 'string' && parsed.version.trim()) {
      return parsed.version.trim()
    }
  } catch {
    // Fallback below.
  }
  return '0.1.0-beta.1'
}

export function platformAssetName(): string {
  const ext = process.platform === 'win32' ? '.exe' : ''
  return `memoryx-${process.platform}-${process.arch}${ext}`
}

export function versionedAssetName(version = readPackageVersion()): string {
  const ext = process.platform === 'win32' ? '.exe' : ''
  return `memoryx-v${version}-${process.platform}-${process.arch}${ext}`
}

export function resolveMemoryxHome(config: MemoryXConfig): string {
  const override = config.memoryxHome?.trim() || process.env.MEMORYX_HOME?.trim()
  if (override) return override
  const homeDir = process.env.HOME || process.env.USERPROFILE || ''
  return path.join(homeDir, '.memoryx')
}

export function findVersionedOrLocalBinary(config: MemoryXConfig): string | null {
  if (config.binaryPath && existsSync(config.binaryPath)) {
    return config.binaryPath
  }
  const envBin = process.env.MEMORYX_BIN
  if (envBin && existsSync(envBin)) {
    return envBin
  }

  const here = path.dirname(fileURLToPath(import.meta.url))
  const repoRoot = path.resolve(here, '..')
  const ext = process.platform === 'win32' ? '.exe' : ''
  const asset = platformAssetName()
  const versionedAsset = versionedAssetName()
  const memHome = resolveMemoryxHome(config)

  const candidates = [
    path.join(repoRoot, 'target', 'release', `memoryx${ext}`),
    path.join(repoRoot, 'target', 'debug', `memoryx${ext}`),
    path.join(repoRoot, 'bin', `memoryx${ext}`),
    path.join(repoRoot, 'bin', asset),
    path.join(memHome, 'bin', versionedAsset),
  ]

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }

  const pathVar = process.env.PATH || ''
  for (const dir of pathVar.split(path.delimiter)) {
    if (!dir) continue
    const candidate = path.join(dir, `memoryx${ext}`)
    if (existsSync(candidate)) {
      return candidate
    }
  }

  return null
}

export function findLegacyCachedBinary(config: MemoryXConfig): string | null {
  const ext = process.platform === 'win32' ? '.exe' : ''
  const asset = platformAssetName()
  const memHome = resolveMemoryxHome(config)
  for (const candidate of [
    path.join(memHome, 'bin', asset),
    path.join(memHome, 'bin', `memoryx${ext}`),
  ]) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

export function findExistingMemoryxBinary(config: MemoryXConfig): string | null {
  return findVersionedOrLocalBinary(config) ?? findLegacyCachedBinary(config)
}

export function resolveMemoryxBinary(config: MemoryXConfig): string {
  const existing = findExistingMemoryxBinary(config)
  if (existing) return existing
  const ext = process.platform === 'win32' ? '.exe' : ''
  return `memoryx${ext}`
}

export class MemoryXClient {
  private baseUrl: string
  private readonly port: number
  private readonly autoStart: boolean
  private readonly autoDownload: boolean
  private readonly releaseRepo: string
  private readonly config: MemoryXConfig
  private readonly memoryxHome: string
  private readonly logger: LoggerLike
  private binary: string | null
  private spawnedChild: ChildProcess | undefined
  private startPromise: Promise<boolean> | undefined
  private downloadPromise: Promise<string | null> | undefined

  constructor(config: MemoryXConfig, logger: LoggerLike) {
    this.config = config
    this.port = config.port ?? 37890
    this.baseUrl = `http://127.0.0.1:${this.port}`
    this.autoStart = config.autoStartDaemon ?? true
    this.autoDownload = config.autoDownloadBinary ?? true
    this.releaseRepo = config.releaseRepo?.trim() || DEFAULT_RELEASE_REPO
    this.memoryxHome = resolveMemoryxHome(config)
    this.binary = findExistingMemoryxBinary(config)
    this.logger = logger
  }

  getUrl(): string {
    return this.baseUrl
  }

  private discoveryBaseUrl(): string | undefined {
    try {
      const infoPath = path.join(this.memoryxHome, 'daemon.json')
      if (!existsSync(infoPath)) return undefined
      const parsed = JSON.parse(readFileSync(infoPath, 'utf8')) as { base_url?: unknown }
      if (typeof parsed.base_url === 'string' && parsed.base_url.startsWith('http://')) {
        return parsed.base_url
      }
    } catch {
      // Ignore stale or unreadable discovery file.
    }
    return undefined
  }

  private async probeDaemon(
    timeoutMs = 300,
  ): Promise<{ healthy: boolean; stale: boolean; pid?: number; url: string }> {
    const candidates = [this.baseUrl]
    const discovered = this.discoveryBaseUrl()
    if (discovered && discovered !== this.baseUrl) {
      candidates.unshift(discovered)
    }
    for (const url of candidates) {
      try {
        const res = await fetch(`${url}/health`, {
          signal: AbortSignal.timeout(timeoutMs),
        })
        if (!res.ok) continue
        const body = (await res.json().catch(() => null)) as { ok?: boolean; pid?: number } | null
        const pid = typeof body?.pid === 'number' ? body.pid : undefined
        this.baseUrl = url

        // Check whether the running daemon supports current analytics endpoints.
        try {
          const cap = await fetch(`${url}/api/analytics`, {
            signal: AbortSignal.timeout(timeoutMs),
          })
          if (cap.status === 404) {
            return { healthy: true, stale: true, pid, url }
          }
        } catch {
          // Ignore transient probe error; treat as healthy.
        }
        return { healthy: true, stale: false, pid, url }
      } catch {
        // Try next candidate.
      }
    }
    return { healthy: false, stale: false, url: this.baseUrl }
  }

  async isHealthy(timeoutMs = 300): Promise<boolean> {
    const res = await this.probeDaemon(timeoutMs)
    return res.healthy
  }

  private async stopStaleDaemon(pid: number): Promise<void> {
    try {
      process.kill(pid, 'SIGTERM')
      const deadline = Date.now() + 600
      while (Date.now() < deadline) {
        try {
          process.kill(pid, 0)
          await new Promise((r) => setTimeout(r, 50))
        } catch {
          break
        }
      }
      try {
        process.kill(pid, 0)
        process.kill(pid, 'SIGKILL')
      } catch {
        // Already exited.
      }
    } catch {
      // Permission or already gone.
    }
    try {
      rmSync(path.join(this.memoryxHome, 'daemon.json'), { force: true })
    } catch {
      // ignore
    }
  }

  async ensureReady(budgetMs = 2500): Promise<boolean> {
    const probe = await this.probeDaemon(250)
    if (probe.healthy && !probe.stale) return true

    if (!this.autoStart) return probe.healthy
    if (this.startPromise) return this.startPromise

    this.startPromise = (async () => {
      if (probe.healthy && probe.stale) {
        // Only recycle a stale daemon if a newer versioned/local binary is available or downloadable.
        const freshBin = await this.ensureVersionedBinaryOnly()
        if (freshBin && probe.pid && probe.pid !== process.pid) {
          this.logger.info(
            `[dsh-memory-x] replacing stale MemoryX daemon (pid ${probe.pid}) with ${freshBin}`,
          )
          await this.stopStaleDaemon(probe.pid)
        } else {
          return true
        }
      }
      return await this.spawnAndWait(budgetMs)
    })().finally(() => {
      this.startPromise = undefined
    })
    return this.startPromise
  }

  private async ensureVersionedBinaryOnly(): Promise<string | null> {
    const localOrVersioned = findVersionedOrLocalBinary(this.config)
    if (localOrVersioned) {
      this.binary = localOrVersioned
      return localOrVersioned
    }
    if (!this.autoDownload) return null
    if (!this.downloadPromise) {
      this.downloadPromise = this.downloadReleaseBinary().finally(() => {
        this.downloadPromise = undefined
      })
    }
    return this.downloadPromise
  }

  private async ensureBinary(): Promise<string | null> {
    const fresh = await this.ensureVersionedBinaryOnly()
    if (fresh) return fresh
    const legacy = findLegacyCachedBinary(this.config)
    if (legacy) {
      this.binary = legacy
      return legacy
    }
    return null
  }

  private async downloadReleaseBinary(): Promise<string | null> {
    const asset = platformAssetName()
    const version = readPackageVersion()
    const versioned = versionedAssetName(version)
    const binDir = path.join(this.memoryxHome, 'bin')
    const targetPath = path.join(binDir, versioned)
    const tmpPath = `${targetPath}.tmp-${process.pid}`

    const urls = [
      `https://github.com/${this.releaseRepo}/releases/download/v${version}/${asset}`,
      `https://github.com/${this.releaseRepo}/releases/latest/download/${asset}`,
    ]

    for (const url of urls) {
      try {
        this.logger.info(`[dsh-memory-x] downloading MemoryX binary from ${url}`)
        const res = await fetch(url, {
          redirect: 'follow',
          signal: AbortSignal.timeout(45_000),
        })
        if (!res.ok) {
          this.logger.warn(`[dsh-memory-x] download HTTP ${res.status} for ${url}`)
          continue
        }
        const buf = Buffer.from(await res.arrayBuffer())
        if (buf.byteLength < 1024) {
          this.logger.warn(`[dsh-memory-x] downloaded asset too small (${buf.byteLength} bytes)`)
          continue
        }
        mkdirSync(binDir, { recursive: true })
        writeFileSync(tmpPath, buf)
        if (process.platform !== 'win32') {
          chmodSync(tmpPath, 0o755)
        }
        renameSync(tmpPath, targetPath)
        this.binary = targetPath
        this.logger.info(`[dsh-memory-x] MemoryX binary installed to ${targetPath}`)
        return targetPath
      } catch (err) {
        this.logger.warn(
          `[dsh-memory-x] failed downloading ${url}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }

    return null
  }

  private async spawnAndWait(budgetMs: number): Promise<boolean> {
    try {
      const bin = await this.ensureBinary()
      if (!bin) {
        this.logger.warn(
          `[dsh-memory-x] memoryx binary not found and auto-download failed; set binaryPath or MEMORYX_BIN.`,
        )
        return false
      }

      const env = { ...process.env }
      if (this.memoryxHome) env.MEMORYX_HOME = this.memoryxHome

      const child = spawn(bin, ['daemon', '--port', String(this.port)], {
        stdio: 'ignore',
        detached: false,
        env,
      })
      child.on('error', (err) => {
        this.logger.warn(`[dsh-memory-x] failed to spawn ${bin}: ${err.message}`)
      })
      child.on('exit', () => {
        if (this.spawnedChild === child) {
          this.spawnedChild = undefined
        }
      })
      this.spawnedChild = child

      const deadline = Date.now() + budgetMs
      while (Date.now() < deadline) {
        if (await this.isHealthy(200)) {
          this.logger.info(`[dsh-memory-x] MemoryX daemon ready at ${this.baseUrl}`)
          return true
        }
        await new Promise((r) => setTimeout(r, 60))
      }
      return await this.isHealthy(250)
    } catch (err) {
      this.logger.warn(
        `[dsh-memory-x] daemon auto-start error: ${err instanceof Error ? err.message : String(err)}`,
      )
      return false
    }
  }

  private async request<T>(
    endpoint: string,
    init?: RequestInit,
    timeoutMs = 2500,
  ): Promise<T> {
    const ok = await this.ensureReady(Math.min(timeoutMs, 2500))
    if (!ok) {
      throw new Error(`MemoryX daemon is unreachable at ${this.baseUrl}`)
    }
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`MemoryX HTTP ${res.status}: ${text}`)
    }
    return (await res.json()) as T
  }

  async getStats(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/stats', { method: 'GET' })
  }

  async getAnalytics(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/analytics', { method: 'GET' })
  }

  async getSetup(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/setup', { method: 'GET' })
  }

  async getDrawer(id: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(`/api/drawer/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
  }

  async archiveMemory(id: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      `/api/memory/${encodeURIComponent(id)}/archive`,
      { method: 'POST', body: '{}' },
    )
  }

  async deleteMemory(id: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(`/api/memory/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  }

  async getWings(): Promise<Array<Record<string, unknown>>> {
    return this.request<Array<Record<string, unknown>>>('/api/wings', { method: 'GET' })
  }

  async getMemories(params: {
    wing?: string
    hall?: string
    status?: string
    limit?: number
  } = {}): Promise<Array<Record<string, unknown>>> {
    const q = new URLSearchParams()
    if (params.wing) q.set('wing', params.wing)
    if (params.hall) q.set('hall', params.hall)
    if (params.status) q.set('status', params.status)
    if (params.limit !== undefined) q.set('limit', String(params.limit))
    return this.request<Array<Record<string, unknown>>>(`/api/memories?${q.toString()}`, {
      method: 'GET',
    })
  }

  async getGraph(params: {
    wing?: string
    host?: string
    include_archived?: boolean
    limit?: number
  } = {}): Promise<Record<string, unknown>> {
    const q = new URLSearchParams()
    if (params.wing) q.set('wing', params.wing)
    if (params.host) q.set('host', params.host)
    if (params.include_archived) q.set('include_archived', 'true')
    if (params.limit !== undefined) q.set('limit', String(params.limit))
    return this.request<Record<string, unknown>>(`/api/graph?${q.toString()}`, {
      method: 'GET',
    })
  }

  async getNote(id: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(`/api/note/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
  }

  async evolve(wingSlug?: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/evolve', {
      method: 'POST',
      body: JSON.stringify(wingSlug ? { wing_slug: wingSlug } : {}),
    }, 10_000)
  }

  async getBrief(cwd?: string, wing?: string, timeoutMs = 750): Promise<BriefResponse | null> {
    try {
      const params = new URLSearchParams()
      if (wing) params.set('wing', wing)
      if (cwd) params.set('cwd', cwd)
      return await this.request<BriefResponse>(`/api/brief?${params.toString()}`, { method: 'GET' }, timeoutMs)
    } catch {
      return null
    }
  }

  async recall(body: {
    query: string
    wing_slug?: string
    cwd?: string
    hall?: string
    limit?: number
    include_superseded?: boolean
    session_id?: string
  }): Promise<RecallResponse> {
    return this.request<RecallResponse>('/api/recall', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async save(body: {
    wing_slug?: string
    cwd?: string
    room_slug?: string
    hall: string
    title: string
    summary: string
    body?: string
    keywords?: string[]
    cause?: string
    outcome?: string
    prevention?: string
    supersedes_id?: string
    session_id?: string
    source_host?: string
    stale_after?: string
    trust_tier?: string
    sources?: Array<{ kind: string; ref_id: string; label?: string; content_hash?: string }>
  }): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/save', {
      method: 'POST',
      body: JSON.stringify({ source_host: 'dsh', ...body }),
    })
  }

  async runCode(body: {
    script: string
    wing_slug?: string
    cwd?: string
    allow_write?: boolean
  }): Promise<CodeModeResponse> {
    return this.request<CodeModeResponse>('/api/code', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async capture(body: {
    wing_slug?: string
    cwd?: string
    session_id: string
    user_text?: string
    assistant_text?: string
    distill?: boolean
  }): Promise<void> {
    await this.request('/api/capture', {
      method: 'POST',
      body: JSON.stringify({ source_host: 'dsh', ...body }),
    })
  }

  async compactStart(body: {
    wing_slug?: string
    cwd?: string
    session_id: string
    summary_text?: string
  }): Promise<void> {
    await this.request('/api/compact/start', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async compactSnapshot(body: {
    wing_slug?: string
    cwd?: string
    session_id: string
  }): Promise<CompactSnapshotResponse | null> {
    try {
      return await this.request<CompactSnapshotResponse>('/api/compact/snapshot', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    } catch {
      return null
    }
  }

  async getLint(opts: { wing?: string; fix?: boolean } = {}): Promise<Record<string, unknown>> {
    const params = new URLSearchParams()
    if (opts.wing) params.set('wing', opts.wing)
    if (opts.fix) params.set('fix', 'true')
    const qs = params.toString()
    return this.request<Record<string, unknown>>(`/api/lint${qs ? `?${qs}` : ''}`)
  }

  async fixLint(wingSlug?: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/lint/fix', {
      method: 'POST',
      body: JSON.stringify(wingSlug ? { wing_slug: wingSlug } : {}),
    })
  }

  async ingestWorkspace(cwd: string, wingSlug?: string, force = false): Promise<{
    wing_slug: string
    files_scanned: number
    files_ingested: number
    skipped_unchanged: number
    skipped_injection: number
    memories_created: number
  } | null> {
    try {
      return await this.request('/api/ingest', {
        method: 'POST',
        body: JSON.stringify({ cwd, wing_slug: wingSlug, force }),
      })
    } catch {
      return null
    }
  }

  async getRecentDrawers(wingSlug?: string, limit = 10): Promise<Array<Record<string, unknown>>> {
    const params = new URLSearchParams()
    if (wingSlug) params.set('wing', wingSlug)
    params.set('limit', String(limit))
    try {
      const res = await this.request<{ ok?: boolean; drawers?: Array<Record<string, unknown>> }>(
        `/api/drawers/recent?${params.toString()}`,
      )
      return Array.isArray(res?.drawers) ? res.drawers : []
    } catch {
      return []
    }
  }

  async overrideBrief(wingSlug: string, briefMarkdown: string): Promise<boolean> {
    try {
      await this.request('/api/brief/override', {
        method: 'POST',
        body: JSON.stringify({ wing_slug: wingSlug, brief_markdown: briefMarkdown }),
      })
      return true
    } catch {
      return false
    }
  }

  async supersedeMemory(oldId: string, newId: string, note?: string): Promise<boolean> {
    try {
      await this.request('/api/memory/supersede', {
        method: 'POST',
        body: JSON.stringify({ old_id: oldId, new_id: newId, note }),
      })
      return true
    } catch {
      return false
    }
  }

  async dispose(): Promise<void> {
    const child = this.spawnedChild
    this.spawnedChild = undefined
    if (!child || child.killed || child.exitCode !== null) return
    child.kill('SIGTERM')
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // ignore
        }
        resolve()
      }, 1500)
      timer.unref?.()
      child.once('exit', () => {
        clearTimeout(timer)
        resolve()
      })
    })
  }
}
