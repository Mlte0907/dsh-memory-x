import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  MemoryAgentController,
  checkBudgetAllowance,
  loadAgentConfig,
  loadAgentUsage,
  recordAgentUsage,
  registerMemoryXApi,
  saveAgentConfig,
} from '../dist/index.mjs'

test('agent-config budget toggle: unlimited when disabled or 0, enforces cap when enabled > 0', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mx-agent-cfg-'))
  try {
    const initial = loadAgentConfig(dir)
    assert.equal(initial.enabled, false)
    assert.equal(initial.dailyBudgetEnabled, false)
    assert.equal(initial.dailyTokenBudget, 0)

    // Unlimited even after heavy usage when budget toggle is off
    recordAgentUsage(dir, { promptTokens: 200_000, completionTokens: 50_000 })
    const usage = loadAgentUsage(dir)
    assert.equal(usage.totalTokens, 250_000)
    const statusOff = checkBudgetAllowance(initial, usage)
    assert.equal(statusOff.allowed, true)
    assert.equal(statusOff.unlimited, true)

    // Unlimited when toggle is on but limit is 0
    const zeroCfg = saveAgentConfig(dir, { dailyBudgetEnabled: true, dailyTokenBudget: 0 })
    assert.equal(checkBudgetAllowance(zeroCfg, usage).allowed, true)
    assert.equal(checkBudgetAllowance(zeroCfg, usage).unlimited, true)

    // Enforces cap when toggle is on and limit > 0
    const cappedCfg = saveAgentConfig(dir, { dailyBudgetEnabled: true, dailyTokenBudget: 100_000 })
    const statusCapped = checkBudgetAllowance(cappedCfg, usage)
    assert.equal(statusCapped.allowed, false)
    assert.equal(statusCapped.unlimited, false)
    assert.equal(statusCapped.remainingTokens, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('MemoryAgentController discovers DSH llm catalog, runs sleep cycle, and falls back on error', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mx-agent-ctrl-'))
  try {
    const saved = []
    const superseded = []
    let overrideBriefVal = ''
    let llmShouldFail = false

    const mockCtx = {
      logger: { info() {}, warn() {}, debug() {}, error() {} },
      get(name) {
        if (name === 'llm') {
          return {
            listProviders: () => [{ id: 'mock-prov', name: 'Mock Provider' }],
            listModels: async () => [{ id: 'free-flash', name: 'Free Flash' }],
            async *stream() {
              if (llmShouldFail) throw new Error('rate limit')
              yield {
                type: 'text-delta',
                text: JSON.stringify({
                  cards: [
                    {
                      hall: 'pitfalls',
                      title: 'Avoid runtime configEditor mutation',
                      summary: 'Write static patch files instead.',
                      cause: 'Electron reload crash',
                      prevention: 'Never mutate configEditor at runtime',
                      keywords: ['cordis', 'patch'],
                    },
                  ],
                  supersedes: [{ old_id: 'mem_1', new_id: 'mem_2', reason: 'newer decision' }],
                  brief_markdown: '## L1 Project Brief — `demo`\n- [mem_2] Use static patch.',
                }),
              }
            },
          }
        }
        return undefined
      },
      on() { return () => {} },
      effect() { return () => {} },
    }

    const mockClient = {
      getRecentDrawers: async () => [{ id: 'drw_1', wing_slug: 'demo', source_host: 'dsh', content: 'fixed React #185' }],
      getMemories: async () => [
        { id: 'mem_1', hall: 'decisions', room_slug: 'ui', title: 'Old', summary: 'Old way', updated_at: '2026-01-01T00:00:00Z' },
        { id: 'mem_2', hall: 'decisions', room_slug: 'ui', title: 'New', summary: 'New way', updated_at: '2026-01-02T00:00:00Z' },
      ],
      save: async (body) => { saved.push(body); return body },
      supersedeMemory: async (oldId, newId, note) => { superseded.push({ oldId, newId, note }); return true },
      overrideBrief: async (_wing, md) => { overrideBriefVal = md; return true },
      getLint: async () => ({ checked_wings: 1, issues_found: 0, issues_fixed: 0 }),
    }

    const ctrl = new MemoryAgentController(mockCtx, mockClient, { memoryxHome: dir }, mockCtx.logger)
    ctrl.updateConfig({ enabled: true, provider: 'mock-prov', model: 'free-flash', dailyBudgetEnabled: false, dailyTokenBudget: 0 })

    const status = await ctrl.getStatus()
    assert.equal(status.llmAvailable, true)
    assert.equal(status.providers.length, 1)
    assert.equal(status.providers[0].models[0].id, 'free-flash')

    const res = await ctrl.runSleepCycle('demo')
    assert.equal(res.ok, true)
    assert.equal(res.saved, 1)
    assert.equal(res.superseded, 1)
    assert.equal(res.briefUpdated, true)
    assert.equal(saved[0].source_host, 'memoryx-agent')
    assert.equal(saved[0].trust_tier, 'evidence_verified')
    assert.ok(overrideBriefVal.includes('L1 Project Brief'))

    // Failure should silently degrade without throwing
    llmShouldFail = true
    const fallback = await ctrl.runSleepCycle('demo')
    assert.equal(fallback.ok, true)
    assert.equal(fallback.saved, 0)

    // Verify /api/memoryx/agent/config is registered ONCE with both GET and POST
    const routes = new Map()
    const registrations = []
    const connCtx = {
      ...mockCtx,
      get(name) {
        if (name === 'connection') {
          return {
            fetch: {
              register(r) {
                registrations.push(r.path)
                routes.set(r.path, r)
                return () => {}
              },
            },
          }
        }
        return mockCtx.get(name)
      },
    }
    registerMemoryXApi(connCtx, mockClient, mockCtx.logger, ctrl)
    assert.ok(routes.has('/api/memoryx/agent/config'))
    assert.equal(registrations.filter((p) => p === '/api/memoryx/agent/config').length, 1)
    assert.deepEqual(routes.get('/api/memoryx/agent/config').methods, ['GET', 'POST'])
    assert.ok(routes.has('/api/memoryx/agent/run'))
    assert.ok(routes.has('/api/memoryx/lint'))

    const cfgGetResp = await routes
      .get('/api/memoryx/agent/config')
      .fetch(new Request('http://localhost/api/memoryx/agent/config', { method: 'GET' }))
    const cfgGetJson = await cfgGetResp.json()
    assert.equal(cfgGetJson.ok, true)
    assert.equal(cfgGetJson.config.model, 'free-flash')

    const cfgPostResp = await routes.get('/api/memoryx/agent/config').fetch(
      new Request('http://localhost/api/memoryx/agent/config', {
        method: 'POST',
        body: JSON.stringify({ dailyBudgetEnabled: true, dailyTokenBudget: 50000 }),
      }),
    )
    const cfgPostJson = await cfgPostResp.json()
    assert.equal(cfgPostJson.ok, true)
    assert.equal(cfgPostJson.config.dailyBudgetEnabled, true)
    assert.equal(cfgPostJson.config.dailyTokenBudget, 50000)

    const lintResp = await routes.get('/api/memoryx/lint').fetch(new Request('http://localhost/api/memoryx/lint'))
    const lintJson = await lintResp.json()
    assert.equal(lintJson.ok, true)
    assert.equal(lintJson.report.checked_wings, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
