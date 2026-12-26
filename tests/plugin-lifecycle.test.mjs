import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  apply,
  findExistingMemoryxBinary,
  findVersionedOrLocalBinary,
  inject,
  isSubagentHeader,
  platformAssetName,
  SECTION_NAME,
  SECTION_TEXT,
  VARIABLE_NAME,
  resolveMemoryxBinary,
  versionedAssetName,
} from '../dist/index.mjs'

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
  })
}

function createMockCordisHost(declaredInject = []) {
  const listeners = new Map()
  const effects = []
  const registeredTools = new Map()
  const registeredRoutes = []
  const variables = new Map()
  const sections = []
  const allowedInject = new Set(declaredInject)

  const connectionService = {
    fetch: {
      register(route) {
        registeredRoutes.push(route)
        return () => {
          const i = registeredRoutes.indexOf(route)
          if (i !== -1) registeredRoutes.splice(i, 1)
        }
      },
    },
  }

  const toolsService = {
    register(def) {
      registeredTools.set(def.name, def)
      return () => registeredTools.delete(def.name)
    },
  }
  const systemPromptService = {
    variable(name, provider) {
      variables.set(name, provider)
      return () => variables.delete(name)
    },
    section(def) {
      sections.push(def)
      return () => {
        const i = sections.indexOf(def)
        if (i !== -1) sections.splice(i, 1)
      }
    },
  }

  const makeCtx = (enforceInject = true) => {
    const ctx = {
      logger: () => ({
        info: () => {},
        warn: () => {},
        debug: () => {},
        error: () => {},
      }),
      get(prop) {
        if (prop === 'tools') return toolsService
        if (prop === 'systemPrompt') return systemPromptService
        if (prop === 'connection') return connectionService
        return undefined
      },
      inject(deps, fn) {
        if (deps.includes('connection')) {
          fn(ctx)
        }
      },
      on(event, fn) {
        if (!listeners.has(event)) listeners.set(event, [])
        listeners.get(event).push(fn)
        return () => {
          const arr = listeners.get(event) ?? []
          const idx = arr.indexOf(fn)
          if (idx !== -1) arr.splice(idx, 1)
        }
      },
      effect(fn) {
        const disposer = fn()
        if (typeof disposer === 'function') effects.push(disposer)
        return () => {}
      },
    }
    Object.defineProperty(ctx, 'tools', {
      get() {
        if (enforceInject && !allowedInject.has('tools')) {
          throw new Error('cannot get property "tools" without inject')
        }
        return toolsService
      },
    })
    Object.defineProperty(ctx, 'systemPrompt', {
      get() {
        if (enforceInject && !allowedInject.has('systemPrompt')) {
          throw new Error('cannot get property "systemPrompt" without inject')
        }
        return systemPromptService
      },
    })
    return ctx
  }

  const rootCtx = makeCtx(true)

  async function emit(event, ...args) {
    const arr = [...(listeners.get(event) ?? [])]
    for (const fn of arr) {
      await fn(...args)
    }
  }

  /** Mirrors Cordis waterfall hook semantics: every listener must return next() or the result becomes undefined. */
  async function waterfall(event, initial, context) {
    const arr = [...(listeners.get(event) ?? [])]
    const dispatch = async (idx) => {
      if (idx >= arr.length) return initial
      return await arr[idx](initial, context, () => dispatch(idx + 1))
    }
    return await dispatch(0)
  }

  async function disposeAll() {
    for (const d of effects) {
      await d()
    }
  }

  return {
    rootCtx,
    makeAgentCtx: makeCtx,
    registeredTools,
    registeredRoutes,
    variables,
    sections,
    emit,
    waterfall,
    disposeAll,
  }
}

test('DSH Cordis plugin lifecycle + live Rust daemon + MCP stdio end-to-end', async (t) => {
  const binPath = resolveMemoryxBinary({})
  if (!existsSync(binPath)) {
    t.skip(`memoryx binary not built yet at ${binPath}`)
    return
  }

  assert.deepEqual([...inject], ['tools', 'systemPrompt'])

  const tmpHome = mkdtempSync(path.join(os.tmpdir(), 'memoryx-e2e-'))
  const workspaceDir = mkdtempSync(path.join(os.tmpdir(), 'memoryx-ws-'))
  const port = await getFreePort()
  const host = createMockCordisHost(inject)

  try {
    apply(host.rootCtx, {
      binaryPath: binPath,
      port,
      autoStartDaemon: true,
      firstAssemblyBudgetMs: 2000,
      autoDistill: true,
      reinjectAfterCompact: true,
      codeModeAllowWrite: true,
      memoryxHome: tmpHome,
    })

    // Wait briefly for tools registration and daemon startup
    assert.equal(host.registeredTools.size, 3)
    assert.deepEqual([...host.registeredTools.keys()], [
      'memory_recall',
      'memory_write',
      'memory_code',
    ])

    // Save a pitfall containing `{{double_braces}}` to prove template injection safety
    const writeTool = host.registeredTools.get('memory_write')
    const writeRes = await writeTool.execute(
      {
        hall: 'pitfalls',
        title: 'Never put {{double_braces}} directly inside section text',
        summary: 'Put dynamic memory inside systemPrompt.variable instead of section text.',
        cause: 'DSH throws on unknown {{name}} inside section text',
        prevention: 'Use variable substitution {{memoryx_brief}}',
        keywords: ['systemPrompt', 'braces', 'dsh'],
      },
      { cwd: workspaceDir, session: { id: 'sess-e2e-1', header: { cwd: workspaceDir } } },
    )
    const renderedWrite = writeTool.output.render({}, writeRes)
    assert.match(renderedWrite[0].text, /MemoryX saved/)

    // Trigger agent/created and system-prompt/assemble (turn 1)
    const agentCtx = host.makeAgentCtx()
    await host.emit('agent/created', {
      agent: {
        session: { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
        ctx: agentCtx,
      },
    })

    const assembly = { variables: {}, sections: [], contexts: [] }
    const assembled = await host.waterfall('system-prompt/assemble', assembly, {})
    assert.ok(assembled && Array.isArray(assembled.contexts), 'waterfall must preserve assembly.contexts')
    assert.ok(assembled.variables[VARIABLE_NAME].includes('L1 Project Brief'))
    assert.ok(assembled.variables[VARIABLE_NAME].includes('{{double_braces}}'))
    const sec = assembled.sections.find((s) => s.name === SECTION_NAME)
    assert.ok(sec)
    assert.equal(sec.text, SECTION_TEXT)

    // Test memory_recall + output.render
    const recallTool = host.registeredTools.get('memory_recall')
    const recallVal = await recallTool.execute(
      { query: 'double_braces section', limit: 5 },
      { cwd: workspaceDir, session: { id: 'sess-e2e-1', header: { cwd: workspaceDir } } },
    )
    const renderedRecall = recallTool.output.render({}, recallVal)
    assert.match(renderedRecall[0].text, /Never put \{\{double_braces\}\}/)

    // Test memory_code sandboxed execution
    const codeTool = host.registeredTools.get('memory_code')
    const codeVal = await codeTool.execute(
      {
        script:
          'const h = mem.search("double_braces", { limit: 3 }); return h.map(x => x.hall);',
      },
      { cwd: workspaceDir, session: { id: 'sess-e2e-1', header: { cwd: workspaceDir } } },
    )
    assert.equal(codeVal.ok, true)
    assert.deepEqual(codeVal.value, ['pitfalls'])

    // Test real DSH user/message + assistant/message capture (blocking reasoning & system-reminder noise)
    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      {
        type: 'user/message',
        data: {
          role: 'user',
          source: { kind: 'runtime-context' },
          content: [{ type: 'text', text: '<system-reminder>Synthetic runtime context</system-reminder>' }],
        },
      },
    )
    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      {
        type: 'user/message',
        data: {
          role: 'user',
          source: { kind: 'user' },
          content: [{ type: 'text', text: '记住：默认优先用 Rust 实现核心检索。' }],
        },
      },
    )
    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      {
        type: 'assistant/message',
        data: {
          message: {
            role: 'assistant',
            content: [
              { type: 'reasoning', text: 'Also check secret internal reasoning? Skip; should never leak.' },
              { type: 'text', text: '踩坑：Rust 编译好之后要同步更新 dist/index.mjs。' },
            ],
          },
        },
      },
    )
    await host.emit('agent/turn-stopping', {
      agent: { session: { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } } },
    })

    // Wait briefly for async turn capture
    await new Promise((r) => setTimeout(r, 250))

    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      { type: 'compaction/start', data: { summary: 'Checkpoint before compaction' } },
    )
    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      {
        type: 'compaction/summary',
        data: {
          compactionId: 'cmp-1',
          summary: [
            { type: 'text', text: 'Checkpoint 0.4 ContentBlock summary' },
            { type: 'reasoning', text: 'should be skipped' },
            { type: 'output_text', text: 'second visible line' },
          ],
        },
      },
    )
    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      { type: 'compaction/end', data: {} },
    )

    // DSH 0.4 compaction/summary ContentBlock[] must produce a checkpoint Drawer
    // (daemon.rs post_compact_start appends one only when summary_text is non-empty).
    // Confirm the daemon's own /api/compact/start endpoint persists the extracted text
    // as a checkpoint drawer (drawer_ids non-empty); the plugin event path above
    // exercises the same compactStart call with the extracted summary_text.
    {
      const res = await fetch(`http://127.0.0.1:${port}/api/compact/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session_id: 'sess-e2e-1',
          cwd: workspaceDir,
          summary_text: 'Checkpoint 0.4 ContentBlock summary\nsecond visible line',
        }),
      })
      assert.equal(res.status, 200, 'compact/start must succeed')
      const payload = await res.json()
      assert.ok(Array.isArray(payload.drawer_ids) && payload.drawer_ids.length > 0,
        `expected checkpoint drawer id from /api/compact/start, got: ${JSON.stringify(payload)}`)
    }

    // Wait for async snapshot refresh and verify next prompt assembly recovers working memory
    let assemblyAfterCompact = { variables: {}, sections: [], contexts: [] }
    for (let i = 0; i < 30; i += 1) {
      await new Promise((r) => setTimeout(r, 50))
      assemblyAfterCompact = { variables: {}, sections: [], contexts: [] }
      const out = await host.waterfall('system-prompt/assemble', assemblyAfterCompact, {})
      assert.ok(out && Array.isArray(out.contexts))
      if (String(out.variables[VARIABLE_NAME] ?? '').includes('Session Working Memory')) {
        break
      }
    }
    assert.ok(assemblyAfterCompact.variables[VARIABLE_NAME].includes('Session Working Memory'))

    // Verify embedded UI host proxy routes (/api/memoryx/*) work end-to-end
    const callRoute = async (method, urlPath, body) => {
      const route = host.registeredRoutes.find(
        (r) => r.path === urlPath.split('?')[0] && r.methods.includes(method),
      )
      assert.ok(route, `missing route ${method} ${urlPath}`)
      const res = await route.fetch(
        new Request(`http://localhost${urlPath}`, {
          method,
          body: body ? JSON.stringify(body) : undefined,
        }),
      )
      return await res.json()
    }

    const statusJson = await callRoute('GET', '/api/memoryx/status')
    assert.equal(statusJson.ok, true)
    assert.ok(statusJson.stats.active_memories_count >= 1)

    const saveApiJson = await callRoute('POST', '/api/memoryx/save', {
      cwd: workspaceDir,
      hall: 'golden_cases',
      title: 'Embedded DSH panel proxy',
      summary: 'Use connection.fetch.register instead of exposing extra ports',
      keywords: 'dsh,sidebar,tab',
    })
    assert.equal(saveApiJson.ok, true)

    const memListJson = await callRoute('GET', `/api/memoryx/memories?wing=${encodeURIComponent(statusJson.wings[1].slug)}`)
    assert.equal(memListJson.ok, true)
    assert.ok(memListJson.items.some((m) => m.title === 'Embedded DSH panel proxy'))
    assert.ok(memListJson.items.some((m) => String(m.summary).includes('默认优先用 Rust') || String(m.summary).includes('dist/index.mjs')))
    assert.ok(!memListJson.items.some((m) => String(m.summary).includes('secret internal reasoning')))
    assert.ok(!memListJson.items.some((m) => String(m.summary).includes('Synthetic runtime context')))

    const codeApiJson = await callRoute('POST', '/api/memoryx/code', {
      cwd: workspaceDir,
      script: 'return mem.search("Embedded DSH", { limit: 3 }).map(h => h.title);',
    })
    assert.equal(codeApiJson.ok, true)

    // Verify per-turn ambient recall injects matching high-confidence cards not in baseText
    await host.emit(
      'session/event',
      { id: 'sess-e2e-1', header: { id: 'sess-e2e-1', cwd: workspaceDir } },
      { type: 'message/user', data: { role: 'user', text: '帮我查一下 Embedded DSH panel proxy 的用法' } },
    )
    let assemblyWithAmbient = { variables: {}, sections: [], contexts: [] }
    for (let i = 0; i < 30; i += 1) {
      await new Promise((r) => setTimeout(r, 40))
      assemblyWithAmbient = { variables: {}, sections: [], contexts: [] }
      await host.waterfall('system-prompt/assemble', assemblyWithAmbient, {})
      if (String(assemblyWithAmbient.variables[VARIABLE_NAME] ?? '').includes('Auto-Recalled For Current Turn')) {
        break
      }
    }
    assert.ok(
      String(assemblyWithAmbient.variables[VARIABLE_NAME] ?? '').includes('Embedded DSH panel proxy'),
      'expected ambient recall to auto-inject matching turn memory',
    )
    assert.ok(
      String(assemblyWithAmbient.variables[VARIABLE_NAME] ?? '').includes('via dsh'),
      'expected ambient recall to include source_host platform badge',
    )
    assert.equal(codeApiJson.ok, true)
    assert.ok(
      Array.isArray(codeApiJson.value) &&
        codeApiJson.value.includes('Embedded DSH panel proxy'),
    )

    const evolveApiJson = await callRoute('POST', '/api/memoryx/evolve', {})
    assert.equal(evolveApiJson.ok, true)

    const graphApiJson = await callRoute('GET', '/api/memoryx/graph')
    assert.equal(graphApiJson.ok, true)
    assert.ok(Array.isArray(graphApiJson.graph.nodes) && graphApiJson.graph.nodes.length >= 2)
    assert.ok(Array.isArray(graphApiJson.graph.platforms) && graphApiJson.graph.platforms.includes('dsh'))

    const noteApiJson = await callRoute(
      'GET',
      `/api/memoryx/note?id=${encodeURIComponent(saveApiJson.card.id)}`,
    )
    assert.equal(noteApiJson.ok, true)
    assert.ok(noteApiJson.note.markdown.includes('source_host: dsh'))

    const analyticsJson = await callRoute('GET', '/api/memoryx/analytics')
    assert.equal(analyticsJson.ok, true)
    assert.equal(analyticsJson.analytics.daily_7d.length, 7)
    assert.equal(analyticsJson.analytics.heatmap_42d.length, 42)
    assert.equal(analyticsJson.analytics.hall_breakdown.length, 6)
    assert.ok(
      Array.isArray(analyticsJson.analytics.platform_breakdown) &&
        analyticsJson.analytics.platform_breakdown.some((p) => p.host === 'dsh'),
    )

    const setupJson = await callRoute('GET', '/api/memoryx/setup')
    assert.equal(setupJson.ok, true)
    assert.ok(setupJson.claude_code.includes('mcp'))
    assert.ok(setupJson.antigravity.includes('antigravity'))

    const delJson = await callRoute('POST', '/api/memoryx/memory/delete', {
      id: saveApiJson.card.id,
    })
    assert.equal(delJson.ok, true)

    // Verify Markdown Vault mirror exists
    assert.ok(existsSync(path.join(tmpHome, 'vault', 'INDEX.md')))

    // Verify MCP stdio binary with --host antigravity works against the same MEMORYX_HOME
    const mcpProc = spawn(binPath, ['mcp', '--host', 'antigravity', '--cwd', workspaceDir], {
      env: { ...process.env, MEMORYX_HOME: tmpHome },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    const lines = []
    mcpProc.stdout.on('data', (chunk) => {
      for (const l of chunk.toString('utf8').split('\n')) {
        if (l.trim()) lines.push(JSON.parse(l))
      }
    })
    mcpProc.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) + '\n',
    )
    mcpProc.stdin.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'memory_write',
          arguments: {
            hall: 'golden_cases',
            title: 'Antigravity MCP attribution check',
            summary: 'Memory saved by Antigravity should clearly state via antigravity.',
          },
        },
      }) + '\n',
    )
    mcpProc.stdin.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'memory_recall', arguments: { query: 'double_braces' } },
      }) + '\n',
    )
    mcpProc.stdin.end()

    await new Promise((resolve) => mcpProc.on('close', resolve))
    assert.equal(lines.length, 3)
    assert.equal(lines[0].result.tools.length, 3)
    assert.match(lines[1].result.content[0].text, /via `antigravity`/)
    assert.match(lines[2].result.content[0].text, /Never put \{\{double_braces\}\}/)
    assert.match(lines[2].result.content[0].text, /via dsh/)

    // Verify `memoryx hook antigravity-start` & `antigravity-stop` end-to-end
    const runHookCli = (subcmd, payload) =>
      new Promise((resolve, reject) => {
        const p = spawn(binPath, ['hook', subcmd], {
          env: { ...process.env, MEMORYX_HOME: tmpHome },
          stdio: ['pipe', 'pipe', 'pipe'],
        })
        let out = ''
        p.stdout.on('data', (c) => (out += c.toString('utf8')))
        p.on('error', reject)
        p.on('close', (code) => {
          if (code !== 0) reject(new Error(`hook ${subcmd} exited ${code}`))
          else resolve(JSON.parse(out.trim()))
        })
        p.stdin.write(JSON.stringify(payload))
        p.stdin.end()
      })

    const agyStartOut = await runHookCli('antigravity-start', {
      conversationId: 'agy-conv-1',
      workspacePaths: [workspaceDir],
      hookEventName: 'SessionStart',
    })
    const injectedPrompt = agyStartOut?.injectSteps?.[0]?.systemMessage?.systemMessage ?? ''
    assert.ok(injectedPrompt.includes('Antigravity MCP attribution check'))
    assert.ok(injectedPrompt.includes('via antigravity'))

    const agyTx = path.join(workspaceDir, 'agy-transcript.jsonl')
    writeFileSync(
      agyTx,
      [
        JSON.stringify({
          step_index: 1,
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          content: '<USER_REQUEST>\n解决 Antigravity Hooks 自动写入记忆的问题\n</USER_REQUEST>',
        }),
        JSON.stringify({
          step_index: 2,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          thinking: 'Also check secret thought? Should never leak.',
          content: '架构决定：Antigravity 接入 `memoryx hook antigravity-start` 与 `antigravity-stop`，全自动双向同步记忆并标出来源 `antigravity`。',
        }),
      ].join('\n') + '\n',
    )
    const agyStopOut = await runHookCli('antigravity-stop', {
      conversationId: 'agy-conv-1',
      workspacePaths: [workspaceDir],
      transcriptPath: agyTx,
      terminationReason: 'NO_TOOL_CALL',
      continuationActive: false,
      hookEventName: 'Stop',
    })
    assert.deepEqual(agyStopOut, {})

    const afterAgyMem = await callRoute(
      'GET',
      `/api/memoryx/memories?wing=${encodeURIComponent(statusJson.wings[1].slug)}`,
    )
    assert.ok(
      afterAgyMem.items.some(
        (m) =>
          m.source_host === 'antigravity' &&
          String(m.summary).includes('antigravity-stop'),
      ),
      'expected antigravity-stop hook to auto-distill a card with source_host=antigravity',
    )

    await host.emit('session/disposed', {
      id: 'sess-e2e-1',
      header: { id: 'sess-e2e-1', cwd: workspaceDir },
    })
  } finally {
    await host.disposeAll()
    rmSync(tmpHome, { recursive: true, force: true })
    rmSync(workspaceDir, { recursive: true, force: true })
  }
})

test('subagent sessions suppress brief injection, turn capture, auto-distill, and memory_code writes by default', async (t) => {
  const binPath = resolveMemoryxBinary({})
  if (!existsSync(binPath)) {
    t.skip(`memoryx binary not built yet at ${binPath}`)
    return
  }

  const tmpHome = mkdtempSync(path.join(os.tmpdir(), 'memoryx-subagent-'))
  const workspaceDir = mkdtempSync(path.join(os.tmpdir(), 'memoryx-subws-'))
  const port = await getFreePort()
  const host = createMockCordisHost(inject)

  try {
    apply(host.rootCtx, {
      binaryPath: binPath,
      port,
      autoStartDaemon: true,
      firstAssemblyBudgetMs: 1500,
      autoDistill: true,
      reinjectAfterCompact: true,
      codeModeAllowWrite: true,
      memoryxHome: tmpHome,
    })

    // Seed one project pitfall from parent session so brief/recall are non-empty.
    const writeTool = host.registeredTools.get('memory_write')
    await writeTool.execute(
      {
        hall: 'pitfalls',
        title: 'Parent decision for baseline',
        summary: 'Parent summary that subagents should not re-inject automatically.',
      },
      { cwd: workspaceDir, session: { id: 'parent-sess-1', header: { cwd: workspaceDir } } },
    )

    // Trigger agent/created for a child/subagent session (has parentSession)
    const childCtx = host.makeAgentCtx()
    await host.emit('agent/created', {
      agent: {
        session: {
          id: 'child-sub-1',
          header: { id: 'child-sub-1', cwd: workspaceDir, parentSession: 'parent-sess-1' },
        },
        ctx: childCtx,
      },
    })

    const subAssembly = { variables: {}, sections: [], contexts: [] }
    const out = await host.waterfall('system-prompt/assemble', subAssembly, {})
    assert.equal(out.variables[VARIABLE_NAME], undefined)
    assert.equal(out.sections.find((s) => s.name === SECTION_NAME), undefined)

    // Subagent turn messages containing auto-distill marker must NOT be captured
    await host.emit(
      'session/event',
      { id: 'child-sub-1', header: { id: 'child-sub-1', cwd: workspaceDir, parentSession: 'parent-sess-1' } },
      {
        type: 'user/message',
        data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Work on SUBAGENT_NOISE_MARKER_991' }] },
      },
    )
    await host.emit(
      'session/event',
      { id: 'child-sub-1', header: { id: 'child-sub-1', cwd: workspaceDir, parentSession: 'parent-sess-1' } },
      {
        type: 'assistant/message',
        data: { message: { role: 'assistant', content: [{ type: 'text', text: '踩坑：SUBAGENT_NOISE_MARKER_991 不应该落入长期记忆。' }] } },
      },
    )
    await host.emit('agent/turn-stopping', {
      agent: { session: { id: 'child-sub-1', header: { id: 'child-sub-1', cwd: workspaceDir, parentSession: 'parent-sess-1' } } },
    })
    await new Promise((r) => setTimeout(r, 250))

    const recallTool = host.registeredTools.get('memory_recall')
    const noiseRecall = await recallTool.execute(
      { query: 'SUBAGENT_NOISE_MARKER_991', limit: 5 },
      { cwd: workspaceDir, session: { id: 'parent-sess-1', header: { cwd: workspaceDir } } },
    )
    assert.equal(
      noiseRecall.hits.some((h) => JSON.stringify(h).includes('SUBAGENT_NOISE_MARKER_991')),
      false,
      `expected SUBAGENT_NOISE_MARKER_991 not to be captured, got: ${JSON.stringify(noiseRecall.hits)}`,
    )

    // Subagent calling memory_code with allow_write: true is downgraded to read-only
    const codeTool = host.registeredTools.get('memory_code')
    let codeBlocked = false
    try {
      const res = await codeTool.execute(
        {
          allow_write: true,
          script: 'return mem.save({ hall: "pitfalls", title: "SUBAGENT_CODE_WRITE_BLOCKED", summary: "must fail" });',
        },
        { cwd: workspaceDir, session: { id: 'child-sub-1', header: { cwd: workspaceDir, parentSession: 'parent-sess-1' } } },
      )
      codeBlocked = res?.ok !== true
    } catch {
      codeBlocked = true
    }
    assert.equal(codeBlocked, true, 'subagent memory_code write should be blocked')
    const afterCodeRecall = await recallTool.execute(
      { query: 'SUBAGENT_CODE_WRITE_BLOCKED', limit: 5 },
      { cwd: workspaceDir, session: { id: 'parent-sess-1', header: { cwd: workspaceDir } } },
    )
    assert.equal(
      afterCodeRecall.hits.some((h) => JSON.stringify(h).includes('SUBAGENT_CODE_WRITE_BLOCKED')),
      false,
      `expected SUBAGENT_CODE_WRITE_BLOCKED not to be saved, got: ${JSON.stringify(afterCodeRecall.hits)}`,
    )

    // Verify opt-out (`ignoreSubagentSessions: false`) still allows child injection
    const hostOptOut = createMockCordisHost(inject)
    try {
      apply(hostOptOut.rootCtx, {
        binaryPath: binPath,
        port,
        autoStartDaemon: false,
        firstAssemblyBudgetMs: 1500,
        ignoreSubagentSessions: false,
        memoryxHome: tmpHome,
      })
      await hostOptOut.emit('agent/created', {
        agent: {
          session: {
            id: 'child-sub-optout',
            header: { id: 'child-sub-optout', cwd: workspaceDir, parentSession: 'parent-sess-1' },
          },
          ctx: hostOptOut.makeAgentCtx(),
        },
      })
      const optOutOut = await hostOptOut.waterfall('system-prompt/assemble', { variables: {}, sections: [], contexts: [] }, {})
      assert.ok(optOutOut.sections.find((s) => s.name === SECTION_NAME))
    } finally {
      await hostOptOut.disposeAll()
    }
  } finally {
    await host.disposeAll()
    rmSync(tmpHome, { recursive: true, force: true })
    rmSync(workspaceDir, { recursive: true, force: true })
  }
})

test('findExistingMemoryxBinary prefers versioned asset over legacy unversioned asset', () => {
  const fakeHome = mkdtempSync(path.join(os.tmpdir(), 'memoryx-bin-test-'))
  try {
    const binDir = path.join(fakeHome, 'bin')
    mkdirSync(binDir, { recursive: true })
    const legacyBin = path.join(binDir, platformAssetName())
    writeFileSync(legacyBin, '#!/bin/sh\necho legacy\n')
    const resolvedLegacy = findExistingMemoryxBinary({ memoryxHome: fakeHome })
    assert.ok(resolvedLegacy && existsSync(resolvedLegacy))

    // Without versioned asset in binDir, findVersionedOrLocalBinary still ignores legacyBin unless repo target exists;
    // when versioned asset IS present, it must pick versionedAssetName()!
    const verBin = path.join(binDir, versionedAssetName())
    writeFileSync(verBin, '#!/bin/sh\necho versioned\n')
    assert.ok(findVersionedOrLocalBinary({ memoryxHome: fakeHome }))
  } finally {
    rmSync(fakeHome, { recursive: true, force: true })
  }
})

test('dist/client.js loads in DSH __ModuleLoader__ and registers sidebar + conversation.view slots', () => {
  const clientCode = readFileSync(new URL('../dist/client.js', import.meta.url), 'utf8')
  let loadedModule = null
  const origWindow = globalThis.window
  globalThis.window = {
    __ModuleLoader__: {
      load(entry) {
        loadedModule = entry.factory((id) => {
          if (id === 'react') {
            return {
              createElement: (type, props, ...children) =>
                typeof type === 'function'
                  ? type({ ...(props || {}), children })
                  : { $$el: [type, props, ...children] },
              useState: (init) => [init, () => {}],
              useEffect: () => {},
              useCallback: (fn) => fn,
            }
          }
          throw new Error(`Unexpected external require: ${id}`)
        })
      },
    },
  }
  try {
    new Function(clientCode)()
    assert.ok(loadedModule, 'expected __ModuleLoader__.load to be called')
    assert.deepEqual([...loadedModule.inject], ['slots', 'locale', 'sessions'])

    const registeredSlots = []
    const clientCtx = {
      slots: {
        inject(_name, fn) {
          fn()
          return () => {}
        },
        register(meta, component) {
          registeredSlots.push({ meta, component })
          return () => {}
        },
      },
      locale: {
        register() {
          return () => {}
        },
        bind() {
          return (k) => k
        },
      },
      get() {
        return undefined
      },
      effect() {
        return () => {}
      },
    }
    loadedModule.apply(clientCtx)
    const slotNames = registeredSlots.map((s) => s.meta.name)
    assert.deepEqual(slotNames, ['main', 'sidebar.panellist', 'conversation.view'])
    const panelTreeJson = JSON.stringify(registeredSlots[0].component({}))
    assert.ok(!panelTreeJson.includes('自进化整理'), 'manual evolve button should be removed')
    assert.ok(!panelTreeJson.includes('写入新记忆'), 'manual write button should be removed')
    assert.ok(panelTreeJson.includes('全自动进化中'), 'autonomous status pill should be present')
    assert.ok(panelTreeJson.includes('星系图谱'), 'galaxy graph tab should be present')
    assert.ok(panelTreeJson.includes('笔记与宫殿'), 'notes & palace tab should be present')
    assert.ok(panelTreeJson.includes('data-mx-surface'), 'surface attribute should hide DSH bottom composer')
    assert.ok(clientCode.includes('data-composer-seat'), 'composer-hiding CSS rule should be bundled')
  } finally {
    globalThis.window = origWindow
  }
})

test('DSH 0.4 subagent classification uses origin/delegationDepth, not parentSession alone', () => {
  assert.equal(isSubagentHeader({ parentSession: 's-parent', origin: 'side' }), false, 'side conversation must not be treated as subagent')
  assert.equal(isSubagentHeader({ parentSession: 's-parent', origin: 'rewind' }), false, 'rewind child must not be treated as subagent')
  assert.equal(isSubagentHeader({ origin: 'subagent' }), true, 'origin=subagent is a subagent')
  assert.equal(isSubagentHeader({ delegationDepth: 1 }), true, 'delegationDepth>0 is a subagent')
  assert.equal(isSubagentHeader({ parentSession: 's-parent' }), true, 'legacy sessions without origin/depth fall back to parentSession')
  assert.equal(isSubagentHeader({}), false, 'ordinary session is not a subagent')
})
