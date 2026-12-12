// scripts/loader-runner.mjs — real Loader composition runner (community
// five-layer model, layer 4). An independent process boots a real Context,
// mounts the vendored Loader with the Include builtin, reads the given
// cordis.yml (service rows + plugin row + config), then asserts the plugin's
// contributions through the authoritative registries and executes one real
// behavior: evidence_add over a local fixture file, then ledger_query back.
//
// Usage: node scripts/loader-runner.mjs <cordis.yml> <fixture-file>
// Exit 0 prints DSH_LOADER_RESULT <json>; any assertion or load failure exits
// non-zero with the reason on stderr (used by the invalid-config and
// default-export regression cases).

import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { buildSessionHeader, checkSessionLog, SessionId } from '@deepseek-ai/dsh-session'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const configArgument = process.argv[2]
const fixtureArgument = process.argv[3]
if (configArgument === undefined) {
  console.error('usage: loader-runner.mjs <cordis.yml> [fixture-file]')
  process.exit(2)
}

const configPath = resolve(configArgument)
// Resolve bare package rows from this repository's dependency tree so the
// composition works with config files written anywhere (e.g. a temp dir).
const configRequire = createRequire(resolve(import.meta.dirname, '../package.json'))

/**
 * R6 helper: build array-backed log data, let the store prepare it, then enter
 * and announce it (the replaced `ctx.sessions.create` did all four steps).
 * @param {import('@deepseek-ai/cordis').Context} ctx - context with a session store.
 * @param {string} id - explicit session id.
 * @returns the live session.
 */
function createSession(ctx, id) {
  const sessionId = SessionId(id)
  // 0.2.3-alpha.4 -> 0.3.0-alpha.1: array session data binds the `sessionData`
  // service it is constructed with (the cordis.yml row provides it on this ctx).
  const data = new ArraySessionData(
    checkSessionLog(sessionId, buildSessionHeader(sessionId), undefined, undefined, 'snapshot'),
    /** @type {any} */ (ctx.sessionData),
  )
  const session = ctx.sessions.prepare(data, { mode: 'create' })
  ctx.effect(function* () {
    yield ctx.sessions.enter(session)
    ctx.sessions.announce(session)
  }, 'loader-runner: createSession')
  return session
}

const ctx = new Context()
try {
  ctx.baseUrl = `${pathToFileURL(dirname(configPath)).href}/`
  await ctx.plugin(Loader)
  ctx.loader.internal = /** @type {any} */ ({
    version: 'v2',
    async import(specifier) {
      if (specifier.startsWith('file:')) return import(specifier)
      if (specifier.startsWith('node:')) return import(specifier)
      const absolute = /^([a-zA-Z]:)?[\\/]/u.test(specifier)
      return import(pathToFileURL(absolute ? specifier : configRequire.resolve(specifier)).href)
    },
  })
  ctx.loader.builtins.include = Include
  await ctx.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await ctx.loader.await()
  // cordis 4.1.0 settles a failed row on its fiber instead of rejecting await().
  for (const entry of ctx.loader.entries()) await entry.fiber
  await rethrowFirstFailedRow()

  // Authoritative registries carry the plugin's contributions.
  const tools = ctx.tools.getAll()
  for (const toolName of ['evidence_add', 'research_report', 'ledger_query']) {
    if (!tools.some(tool => tool.name === toolName)) {
      throw new Error(`Loader composition: ${toolName} tool is missing from the tools registry`)
    }
  }
  if (ctx.get('researchReport') === undefined) {
    throw new Error('Loader composition: ctx.researchReport service is missing')
  }

  // Real behavior through the real tool runtime: add one local fixture as
  // evidence, then read the binding back.
  let addedId
  if (fixtureArgument !== undefined) {
    const fixturePath = resolve(fixtureArgument)
    const session = createSession(ctx, 'dsh-research-report-loader-runner')
    const agent = /** @type {any} */ ({
      id: session.id,
      options: { provider: 'deepseek', model: 'demo-model' },
      session,
      inbox: {},
      status: 'idle',
      ctx,
      cancel: () => undefined,
      whenIdle: async () => undefined,
      runMaintenance: async (task) => task(new AbortController().signal),
      send: () => undefined,
      followup: () => undefined,
      steer: () => undefined,
      inject: () => undefined,
    })
    const addedBatch = await ctx.tools.execute({
      calls: [{ type: 'tool-call', id: /** @type {any} */ ('loader-1'), name: 'evidence_add', arguments: JSON.stringify({ origin: fixturePath, title: 'loader fixture' }) }],
      agent,
      signal: new AbortController().signal,
    })
    const added = addedBatch.results[0]?.result
    if (added === undefined) throw new Error('evidence_add settled no result')
    const addedText = added.content.map(block => ('text' in block ? block.text : '')).join('')
    if (added.isError || !addedText.includes('ev-')) {
      throw new Error(`Loader composition: evidence_add failed: ${addedText}`)
    }
    addedId = /ev-[0-9a-f]{12}/u.exec(addedText)?.[0]
    const queriedBatch = await ctx.tools.execute({
      calls: [{ type: 'tool-call', id: /** @type {any} */ ('loader-2'), name: 'ledger_query', arguments: JSON.stringify({ evidenceId: addedId }) }],
      agent,
      signal: new AbortController().signal,
    })
    const queried = queriedBatch.results[0]?.result
    if (queried === undefined) throw new Error('ledger_query settled no result')
    const queriedText = queried.content.map(block => ('text' in block ? block.text : '')).join('')
    if (queried.isError || !queriedText.includes(addedId ?? '')) {
      throw new Error(`Loader composition: ledger_query failed: ${queriedText}`)
    }
  }

  const summary = {
    tools: tools.map(tool => tool.name),
    service: 'researchReport',
    ...(addedId === undefined ? {} : { evidenceId: addedId }),
  }
  process.stdout.write(`DSH_LOADER_RESULT ${JSON.stringify(summary)}\n`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
} finally {
  await ctx.fiber.dispose()
}

/**
 * Re-throw the first FAILED loader row's own reason.
 *
 * `cordis-plugin-loader` 1.0.6 dropped the failure surface `await()` had in 1.0.4: the old body
 * collected every `entry._await()` outcome and threw the single failure (or an AggregateError),
 * while the new body only drains `_initTask || fiber.inertia` and so resolves even when a row's
 * `apply` threw. Without this the negative composition regressions report the runner's own
 * downstream symptom instead of the reason they assert. `fiber.await()` still rethrows the
 * stored error, so the reason comes back without touching the logger.
 *
 * `DSH_LOADER_RUNNER_NO_RETHROW=1` disables it for re-measurement only.
 */
async function rethrowFirstFailedRow() {
  if (process.env.DSH_LOADER_RUNNER_NO_RETHROW === '1') return
  const failures = []
  for (const entry of ctx.loader.entries()) {
    // FiberState.FAILED === 3 (const enum, erased at runtime).
    if (entry?.fiber?.state !== 3) continue
    try {
      await entry.fiber.await()
    } catch (error) {
      failures.push(error instanceof Error ? error : new Error(String(error)))
    }
  }
  if (failures.length === 1) throw failures[0]
  if (failures.length > 1) throw new AggregateError(failures, 'loader fibers failed')
}
