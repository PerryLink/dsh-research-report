/**
 * The optional `/research-report` human command surface: a real commands
 * registry dispatches list/latest/verify/trail handlers without creating a
 * model message.
 * @module dsh-research-report/test/commands.spec
 */

import CommandRuntime from '@deepseek-ai/dsh-commands'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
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

async function setup(sessionId: string): Promise<BaseHarness> {
  const base = await mountBase(sessionId)
  bases.push(base)
  fibers.push(await base.ctx.plugin(CommandRuntime))
  fibers.push(await mountPlugin(base))
  return base
}

async function dispatch(base: BaseHarness, line: string) {
  const execution = await base.ctx.commands.execute(base.agent, line, [], new AbortController().signal)
  if (execution === undefined) throw new Error(`command was not registered: ${line}`)
  return execution.result
}

describe('/research-report command', () => {
  it('lists, shows, and verifies a sealed report', async () => {
    const base = await setup('command-list-verify')
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'inline:command',
      content: '2025 年市场规模为 1,280 亿元。',
      title: '命令证据',
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
      topic: '命令测试',
      sections: [{ heading: '市场规模', paragraphs: [{ text: '市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
      claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: [added.evidenceId] }],
      evidenceRefs: [added.evidenceId],
    }))
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return

    const help = await dispatch(base, '/research-report help')
    expect(help.kind).toBe('success')
    expect(help.text).toContain('Usage: /research-report')

    const list = await dispatch(base, '/research-report list')
    expect(list.kind).toBe('success')
    expect(list.text).toContain('命令测试')
    expect(list.text).toContain(sealed.sealHash.slice(0, 12))

    const badDir = path.join(base.root, 'reports', 'bad-dir')
    await mkdir(badDir, { recursive: true })
    await writeFile(path.join(badDir, 'manifest.json'), '{"schema":"wrong"}', 'utf8')
    const listWithProblem = await dispatch(base, '/research-report list')
    expect(listWithProblem.kind).toBe('success')
    expect(listWithProblem.text).toContain('skipped 1 invalid manifest')

    const latest = await dispatch(base, '/research-report latest')
    expect(latest.kind).toBe('success')
    expect(latest.text).toContain(sealed.sealHash)

    const verify = await dispatch(base, '/research-report verify latest')
    expect(verify.kind).toBe('success')
    expect(verify.text).toContain('Overall: OK')

    const bySeal = await dispatch(base, `/research-report verify ${sealed.sealHash.slice(0, 8)}`)
    expect(bySeal.kind).toBe('success')
    const relative = path.relative(path.join(base.root, 'reports'), sealed.reportDir)
    const byPath = await dispatch(base, `/research-report verify ${relative}`)
    expect(byPath.kind).toBe('success')

    const trail = await dispatch(base, '/research-report trail')
    expect(trail.kind).toBe('success')
    expect(trail.text).toContain('Evidence: 1 · Claims: 1')
  })

  it('handles an empty report root, invalid manifests, and bad selectors', async () => {
    const base = await setup('command-empty-root')
    const empty = await dispatch(base, '/research-report list')
    expect(empty.kind).toBe('success')
    expect(empty.text).toContain('no sealed reports')
    const noLatest = await dispatch(base, '/research-report latest')
    expect(noLatest.kind).toBe('error')
    const badLimit = await dispatch(base, '/research-report list 0')
    expect(badLimit.kind).toBe('error')
    expect(badLimit.text).toContain('limit must be')

    const badDir = path.join(base.root, 'reports', 'bad-dir')
    await mkdir(badDir, { recursive: true })
    await writeFile(path.join(badDir, 'manifest.json'), '{"schema":"wrong"}', 'utf8')
    const withProblems = await dispatch(base, '/research-report list')
    expect(withProblems.kind).toBe('success')
    expect(withProblems.text).toContain('invalid manifest(s): 1')
    const missing = await dispatch(base, '/research-report verify deadbeef')
    expect(missing.kind).toBe('error')
  })

  it('reports an unknown subcommand as an error with usage', async () => {
    const base = await setup('command-unknown')
    const result = await dispatch(base, '/research-report nonsense')
    expect(result.kind).toBe('error')
    expect(result.text).toContain('unknown subcommand')
    expect(result.text).toContain('Usage: /research-report')
  })
})
