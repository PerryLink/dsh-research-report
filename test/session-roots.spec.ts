/**
 * Session-scoped storage roots: with relative ledgerRoot/reportRoot config,
 * two sessions with different working directories get separate ledgers and
 * report roots (the DSH Desktop multi-workspace case). Absolute config roots
 * remain host-level (covered by the other suites).
 * @module dsh-research-report/test/session-roots.spec
 */

import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { createSession, executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { LedgerQueryValue } from '../src/tools/ledger-query.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'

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

describe('session-scoped relative roots', () => {
  it('separates evidence and sealed reports by session working directory', async () => {
    const base = await mountBase('roots-session-a')
    bases.push(base)
    const second = createSession(base.ctx, 'roots-session-b')
    const workspaceA = path.join(base.root, 'workspace-a')
    const workspaceB = path.join(base.root, 'workspace-b')
    await mkdir(workspaceA, { recursive: true })
    await mkdir(workspaceB, { recursive: true })
    const directories = new Map<string, string>([
      [base.session.id, workspaceA],
      [second.id, workspaceB],
    ])
    base.ctx.provide('workingDirectory', { get: (session: { id: string }) => directories.get(session.id) } as never)
    fibers.push(await mountPlugin(base, { ledgerRoot: '.research-ledger', reportRoot: 'research-reports' }))

    const secondAgent = {
      id: second.id,
      session: second,
      status: 'idle',
      options: {},
      reserveTurnAdmission: () => () => undefined,
    } as unknown as Agent

    const addedA = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'inline:a',
      content: '仅属于工作区 A 的证据（111）。',
      title: 'A evidence',
    }))
    expect(addedA.ok).toBe(true)
    const addedB = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'inline:b',
      content: '仅属于工作区 B 的证据（222）。',
      title: 'B evidence',
    }, { agent: secondAgent }))
    expect(addedB.ok).toBe(true)
    if (!addedA.ok || !addedB.ok) return

    const bView = valueOf<LedgerQueryValue>(await executeTool(base, 'ledger_query', {
      evidenceId: addedB.evidenceId,
    }, { agent: secondAgent }))
    expect(bView.kind).toBe('evidence')

    const crossSession = valueOf<LedgerQueryValue>(await executeTool(base, 'ledger_query', {
      evidenceId: addedA.evidenceId,
    }, { agent: secondAgent }))
    expect(crossSession.kind).toBe('not-found')

    const aView = valueOf<LedgerQueryValue>(await executeTool(base, 'ledger_query', {
      evidenceId: addedA.evidenceId,
    }))
    expect(aView.kind).toBe('evidence')

    const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
      topic: '工作区 B 报告',
      sections: [{ heading: '证据', paragraphs: [{ text: '证据内容为 222。', claimIds: ['c1'] }] }],
      claims: [{ id: 'c1', text: '证据内容为 222', evidenceIds: [addedB.evidenceId] }],
      evidenceRefs: [addedB.evidenceId],
    }, { agent: secondAgent }))
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    expect(sealed.reportDir.startsWith(path.join(workspaceB, 'research-reports') + path.sep)).toBe(true)
    expect(sealed.reportDir.startsWith(path.join(workspaceA, 'research-reports') + path.sep)).toBe(false)
  })
})
