/**
 * Shared test harness: REAL Cordis `Context`, REAL `SessionStore`/`Session`,
 * the REAL `SystemPrompt`/`ToolRuntime` registries, and the REAL process-local
 * job registry (`LocalJobRegistry` with a test controller attached) from the
 * 0.3.0-rc.3 peers. Nothing here is a hand-written mock of a service.
 * @module dsh-research-report/test/harness
 */

import { Context } from '@deepseek-ai/cordis'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { buildSessionHeader, checkSessionLog, SessionId, type Session } from '@deepseek-ai/dsh-session'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionStore from '@deepseek-ai/dsh-session-store'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import type { ToolExecution, ToolExecutionResult } from '@deepseek-ai/dsh-tools'
import { LocalJobRegistry } from '@deepseek-ai/dsh-jobs-local'
import type { Agent } from '@deepseek-ai/dsh-agent'

/** Everything a mounted base hands back to a test. */
export interface BaseHarness {
  /** The mounting context (session store + system prompt + tools + jobs). */
  readonly ctx: Context
  /** A real session created on the mounted store. */
  readonly session: Session
  /** A minimal real-shaped agent pointing at the session (for scoped resolution). */
  readonly agent: Agent
  /** The temp root owning the ledger/report directories (delete on teardown). */
  readonly root: string
}

/**
 * Create and publish a live Session on the 0.2.3 API: array-backed data is
 * prepared by the store, entered, and announced, and the effect owns the
 * detach. This replaces the removed synchronous `ctx.sessions.create`.
 * @param ctx - the context mounting a SessionStore.
 * @param id - explicit session id (the new API has no generated ids).
 * @returns the live store-owned session.
 */
export function createSession(ctx: Context, id: string): Session {
  const sessionId = SessionId(id)
  // 0.2.3-alpha.4 -> 0.3.0-alpha.1: array session data binds the `sessionData`
  // service it is constructed with.
  const data = new ArraySessionData(
    checkSessionLog(sessionId, buildSessionHeader(sessionId), undefined, undefined, 'snapshot'),
    ctx.sessionData,
  )
  const session = ctx.sessions.prepare(data, { mode: 'create' })
  ctx.effect(function* () {
    yield ctx.sessions.enter(session)
    ctx.sessions.announce(session)
  }, 'test: createSession')
  return session
}

/**
 * Mount the real services the plugin injects, plus a real session and a
 * minimal agent for scoped tool resolution. The temp root is fresh per base.
 * @param sessionId - session id to create (defaults to `rr-harness`).
 * @param options - `jobs: false` mounts without the local job registry (for
 *   the "no jobs" verifier path).
 * @returns the mounted base.
 */
export async function mountBase(sessionId = 'rr-harness', options: { jobs?: boolean } = {}): Promise<BaseHarness> {
  const ctx = new Context()
  // 0.3.0-alpha.1: the projection registry injects the sessionData service.
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionStore)
  // 0.2.3: SystemPrompt injects the projection registry, so it must be mounted
  // before the prompt service whose sections the plugin registers.
  await ctx.plugin(SessionProjectionRegistry)
  const session = createSession(ctx, sessionId)
  await ctx.plugin(SystemPrompt, { personaPrefix: '' })
  await ctx.plugin(ToolRuntime)
  // 0.2.3: registration and scoped dispatch live behind a pluggable tool root.
  await ctx.plugin(NativeToolRegistry)
  if (options.jobs !== false) {
    await ctx.plugin(LocalJobRegistry, { maxConcurrentJobsPerOwner: 10 })
    // A root-attached controller serves every owner (dsh-tool-jobs plays this
    // role in the shipped profiles).
    ctx.jobs.attachController('test')
  }
  const root = await mkdtemp(path.join(tmpdir(), 'rr-test-'))
  const agent = {
    id: session.id,
    session,
    status: 'idle',
    options: {},
    reserveTurnAdmission: () => () => undefined,
  } as unknown as Agent
  return { ctx, session, agent, root }
}

/** Remove the temp root a base was mounted on (only own mkdtemp dirs). */
export async function unmountBase(base: BaseHarness): Promise<void> {
  const expected = path.join(tmpdir(), 'rr-test-')
  if (!base.root.startsWith(expected)) throw new Error(`refusing to remove non-harness dir: ${base.root}`)
  // Async fire-and-forget jobs (the read-only verifier appends to the sealed
  // note after `assemble` returns) race the removal: their O_CREAT append can
  // re-create a file between the recursive unlink pass and the final rmdir,
  // surfacing as ENOTEMPTY on Linux. Retry briefly to close that window.
  for (let attempt = 0; ; attempt++) {
    try {
      await rm(base.root, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt >= 20) throw error
      await new Promise(resolve => setTimeout(resolve, 25))
    }
  }
}

/** Mount the plugin under test on a harness context with temp-rooted config. */
export async function mountPlugin(base: BaseHarness, config: Record<string, unknown> = {}) {
  const plugin = await import('../src/index.ts')
  return base.ctx.plugin(plugin as never, {
    ledgerRoot: path.join(base.root, 'ledger'),
    reportRoot: path.join(base.root, 'reports'),
    ...config,
  } as never)
}

let callCounter = 0

/**
 * Execute one registered tool through the REAL tool runtime pipeline.
 * @param base - the mounted base.
 * @param name - the tool name.
 * @param args - the arguments (validated by the registry).
 * @param options - set `agent: false` for an agentless execution (background
 *   jobs then start unowned; the minimal harness agent is not enrolled in a
 *   real agents registry, which job ownership validation requires), or supply
 *   another agent (for multi-session/multi-workspace tests).
 * @returns the settled execution result.
 */
export async function executeTool(
  base: BaseHarness,
  name: string,
  args: Record<string, unknown>,
  options: { agent?: false | Agent } = {},
): Promise<ToolExecutionResult> {
  callCounter += 1
  const CallId = ((id: string) => id) as unknown as (id: string) => ToolExecution['callId']
  const agent = options.agent === false ? undefined : options.agent ?? base.agent
  // 0.2.2: execute() takes a whole batch and settles one result per call.
  const batch = await base.ctx.tools.execute({
    calls: [{ type: 'tool-call', id: CallId(`rr-test-${callCounter}`), name, arguments: JSON.stringify(args) }],
    ...(agent === undefined ? {} : { agent }),
    signal: new AbortController().signal,
  })
  const outcome = batch.results[0]
  if (outcome === undefined) throw new Error(`tool executor settled no result for ${name}`)
  return outcome.result
}
