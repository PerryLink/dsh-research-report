/**
 * Session-anchored evidence through the optional ctx.sessionQuery seam:
 * auto-capture the deterministic event-range projection, reject an inline
 * content mismatch, and verify a claim against the captured snapshot.
 * @module dsh-research-report/test/session-evidence.spec
 */

import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'
import type { LedgerQueryValue } from '../src/tools/ledger-query.ts'
import type { LocalResearchReportService } from '../src/provider-local.ts'
import { projectSessionEvents, SESSION_PROJECTION_VERSION } from '../src/session-evidence.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

function valueOf<T>(result: { isError: boolean; value?: unknown }): T {
  if (result.isError) throw new Error('tool execution failed unexpectedly')
  return result.value as T
}

function installSessionQuery(base: BaseHarness): void {
  const fake = {
    readSession: async (sessionId: string) => {
      if (sessionId !== base.session.id) throw new Error('session not found')
      return { events: base.session.snapshotEvents() }
    },
  }
  const dispose = base.ctx.provide('sessionQuery', fake)
  fibers.push({ dispose: async () => { dispose() } })
}

async function appendToolCall(base: BaseHarness, text: string): Promise<number> {
  base.session.append('tool/call', {
    turn: 1,
    step: 1,
    callId: 'call-1' as never,
    name: 'web_search',
    arguments: JSON.stringify({ query: text }),
  })
  const last = base.session.snapshotEvents().at(-1)
  if (last === undefined) throw new Error('no session event')
  return last.seq
}

async function setup(sessionId: string): Promise<BaseHarness> {
  const base = await mountBase(sessionId)
  bases.push(base)
  fibers.push(await mountPlugin(base))
  installSessionQuery(base)
  return base
}

describe('sessionQuery-backed evidence', () => {
  it('auto-captures a session range with no inline content and verifies a claim against it', async () => {
    const base = await setup('session-evidence-auto')
    const seq = await appendToolCall(base, '2025 年市场规模为 1,280 亿元')
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'session:session-evidence-auto',
      title: '会话中的市场规模',
      sessionRef: { sessionId: base.session.id, eventRange: { start: seq, end: seq } },
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.sessionRefVerified).toBe(true)
    expect(added.originVerified).toBe(true)

    const service = base.ctx.get('researchReport') as LocalResearchReportService
    const content = await service.readEvidenceContent(added.evidenceId)
    expect(content?.integrity).toBe('ok')
    expect(content?.content).toContain('2025 年市场规模为 1,280 亿元')

    const queried = valueOf<LedgerQueryValue>(await executeTool(base, 'ledger_query', { evidenceId: added.evidenceId }))
    expect(queried.kind).toBe('evidence')
    if (queried.kind === 'evidence') {
      expect(queried.evidence.sessionRefVerified).toBe(true)
      expect(queried.evidence.sessionProjectionVersion).toContain('session-text')
    }

    const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
      topic: '会话证据',
      sections: [{ heading: '市场规模', paragraphs: [{ text: '市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
      claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: [added.evidenceId] }],
      evidenceRefs: [added.evidenceId],
    }))
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    expect(sealed.verdicts.find(verdict => verdict.claimId === 'c1')?.status).toBe('verified')
  })

  it('rejects inline content that is not a verbatim substring of the session projection', async () => {
    const base = await setup('session-evidence-mismatch')
    const seq = await appendToolCall(base, '2025 年市场规模为 1,280 亿元')
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'session:session-evidence-mismatch',
      content: '市场规模为 9,999 亿元',
      sessionRef: { sessionId: base.session.id, eventRange: { start: seq, end: seq } },
    }))
    expect(added.ok).toBe(false)
    if (!added.ok) expect(added.error.code).toBe('SESSION_REF_MISMATCH')
  })

  it('marks matching inline content as session-verified but still origin-unverified', async () => {
    const base = await setup('session-evidence-inline')
    const seq = await appendToolCall(base, '2025 年市场规模为 1,280 亿元')
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'session:session-evidence-inline',
      content: '2025 年市场规模为 1,280 亿元',
      sessionRef: { sessionId: base.session.id, eventRange: { start: seq, end: seq } },
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.sessionRefVerified).toBe(true)
    expect(added.originUnverified).toBe(true)
  })

  it('fails loud when sessionRef has no content and no sessionQuery service is mounted', async () => {
    const base = await mountBase('session-evidence-unavailable')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'session:session-evidence-unavailable',
      sessionRef: { sessionId: 'sess-1', eventRange: { start: 0, end: 0 } },
    }))
    expect(added.ok).toBe(false)
    if (!added.ok) expect(added.error.code).toBe('SESSION_QUERY_UNAVAILABLE')
  })
})

describe('session text projection', () => {
  it('projects text/tool events and skips structural, reasoning, and unknown events without seq numbers', () => {
    const events = [
      {
        type: 'user/message',
        seq: 0,
        data: {
          content: [
            { type: 'text', text: ' Hello ' },
            { type: 'reasoning', text: 'hidden reasoning' },
            { type: 'tool-call', name: 'search', arguments: '{"q":1}' },
            { type: 'image' },
          ],
        },
      },
      {
        type: 'assistant/message',
        seq: 1,
        data: { message: { content: [{ type: 'text', text: 'World' }, { type: 'reasoning', text: 'x' }] } },
      },
      { type: 'tool/call', seq: 2, data: { name: 'calc', arguments: '1+1' } },
      {
        type: 'tool/result',
        seq: 3,
        data: { message: { content: [{ type: 'text', text: 'Result' }] }, error: { name: 'E', code: 'C' } },
      },
      { type: 'turn/end', seq: 4, data: { reason: { kind: 'error', error: { message: 'boom' } } } },
      { type: 'turn/end', seq: 5, data: { reason: { kind: 'completed' } } },
      { type: 'turn/end', seq: 6, data: { reason: { kind: 'max-tokens' } } },
      { type: 'turn/start', seq: 7, data: {} },
      { type: 'unknown/event', seq: 8, data: {} },
    ] as never
    const text = projectSessionEvents(events)
    expect(text).toContain('## user/message\nHello\nsearch\n{"q":1}')
    expect(text).toContain('## assistant/message\nWorld')
    expect(text).toContain('## tool/call\ncalc\n1+1')
    expect(text).toContain('## tool/result\nResult\nE\nC')
    expect(text).toContain('## turn/end\nboom')
    expect(text).toContain('## turn/end\nmax-tokens')
    expect(text).not.toContain('hidden reasoning')
    expect(text).not.toContain('turn/start')
    expect(text).not.toContain('unknown/event')
    expect(text).not.toContain('seq')
    expect(projectSessionEvents([])).toBe('')
    expect(SESSION_PROJECTION_VERSION).toBe('dsh-research-report/session-text@v1')
  })
})
