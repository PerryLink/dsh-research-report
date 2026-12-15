/**
 * Self-contained bundle tests: bound evidence is copied into the sealed report
 * directory, the manifest lists every sealed file, and the standalone verifier
 * can check claims without a workspace ledger. A tampered bundle file or an
 * unexpected report-directory file must fail.
 * @module dsh-research-report/test/bundle.spec
 */

import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'
import type { ReportManifest } from '../src/assemble.ts'
import { manifestHasBundledEvidence, verifySealedReport } from '../src/verify-sealed.ts'
import { listReportFiles } from '../src/report-files.ts'
import type { LocalResearchReportService } from '../src/provider-local.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
const copies: string[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
  await Promise.all(copies.splice(0).map(copy => rm(copy, { recursive: true, force: true })))
})

function valueOf<T>(result: { isError: boolean; value?: unknown }): T {
  if (result.isError) throw new Error('tool execution failed unexpectedly')
  return result.value as T
}

async function sealOne(base: BaseHarness): Promise<{ reportDir: string; sealHash: string; hash: string; id: string }> {
  const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
    origin: 'fixtures/market-size.md',
    title: '市场规模快照',
  }))
  if (!added.ok) throw new Error(added.error.message)
  const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
    topic: '自包含包',
    sections: [{ heading: '市场规模', paragraphs: [{ text: '2025 年市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
    claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: [added.evidenceId] }],
    evidenceRefs: [added.evidenceId],
  }))
  if (sealed.kind !== 'sealed') throw new Error('report did not seal')
  return { reportDir: sealed.reportDir, sealHash: sealed.sealHash, hash: added.hash, id: added.evidenceId }
}

async function verifyWithoutLedger(reportDir: string, sealHash: string) {
  return verifySealedReport(reportDir, sealHash, {
    readFile: (file: string) => readFile(file, 'utf8'),
    readEvidenceContent: async () => undefined,
    listFiles: listReportFiles,
  })
}

async function copyReport(reportDir: string): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'rr-bundle-'))
  copies.push(root)
  const copy = path.join(root, 'report')
  await cp(reportDir, copy, { recursive: true })
  return copy
}

describe('self-contained sealed report', () => {
  it('bundles bound evidence and lists every sealed file in the manifest', async () => {
    const base = await mountBase('bundle-manifest')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const report = await sealOne(base)
    const manifest = JSON.parse(await readFile(path.join(report.reportDir, 'manifest.json'), 'utf8')) as ReportManifest
    expect(manifestHasBundledEvidence(manifest)).toBe(true)
    const paths = (manifest.files ?? []).map(file => file.path)
    expect(paths).toContain('report.md')
    expect(paths).toContain('verification.jsonl')
    expect(paths).toContain('disconfirmation.jsonl')
    expect(paths).toContain(`evidence/${report.hash}`)
    expect(await readFile(path.join(report.reportDir, 'evidence', report.hash), 'utf8')).toContain('1,280')
    expect(await readFile(path.join(report.reportDir, 'report.md'), 'utf8')).toContain('bundled under `evidence/')
  })

  it('verifies a sealed report without any ledger using only its own evidence files', async () => {
    const base = await mountBase('bundle-no-ledger')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const report = await sealOne(base)
    const copy = await copyReport(report.reportDir)
    const result = await verifyWithoutLedger(copy, report.sealHash)
    expect(result.ok).toBe(true)
    expect(result.filesHashMatches).toBe(true)
    expect(result.claimChecks[0]).toMatchObject({ claimId: 'c1', recorded: 'verified', recomputed: 'verified', match: true })
  })

  it('fails when a bundled evidence file is tampered', async () => {
    const base = await mountBase('bundle-tamper-evidence')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const report = await sealOne(base)
    const copy = await copyReport(report.reportDir)
    const objectPath = path.join(copy, 'evidence', report.hash)
    const content = await readFile(objectPath, 'utf8')
    await writeFile(objectPath, content.replace('1,280', '9,999'), 'utf8')
    const result = await verifyWithoutLedger(copy, report.sealHash)
    expect(result.ok).toBe(false)
    expect(result.filesHashMatches).toBe(false)
    expect(result.fileProblems.some(problem => problem.includes(`evidence/${report.hash}`))).toBe(true)
    expect(result.claimChecks[0]?.recomputed).toBe('contradicted')
  })

  it('fails when an unexpected file is placed in the report directory', async () => {
    const base = await mountBase('bundle-extra-file')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const report = await sealOne(base)
    const copy = await copyReport(report.reportDir)
    await writeFile(path.join(copy, 'extra.txt'), 'not sealed', 'utf8')
    const result = await verifyWithoutLedger(copy, report.sealHash)
    expect(result.ok).toBe(false)
    expect(result.filesHashMatches).toBe(false)
    expect(result.unexpectedFiles).toContain('extra.txt')
  })

  it('keeps known post-seal artifacts allowed', async () => {
    const base = await mountBase('bundle-post-seal-artifact')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const report = await sealOne(base)
    const copy = await copyReport(report.reportDir)
    await mkdir(copy, { recursive: true })
    const result = await verifyWithoutLedger(copy, report.sealHash)
    expect(result.ok).toBe(true)
    expect(result.unexpectedFiles).toEqual([])
  })

  it('keeps the report hash-only when includeEvidence is none', async () => {
    const base = await mountBase('bundle-none')
    bases.push(base)
    fibers.push(await mountPlugin(base, { includeEvidence: 'none' }))
    const report = await sealOne(base)
    const manifest = JSON.parse(await readFile(path.join(report.reportDir, 'manifest.json'), 'utf8')) as ReportManifest
    expect(manifestHasBundledEvidence(manifest)).toBe(false)
    expect((manifest.files ?? []).some(file => file.path.startsWith('evidence/'))).toBe(false)
    expect(await readFile(path.join(report.reportDir, 'report.md'), 'utf8')).not.toContain('bundled under `evidence/')
  })

  it('refuses to seal when the sealed file bundle exceeds maxBundleBytes', async () => {
    const base = await mountBase('bundle-too-large')
    bases.push(base)
    fibers.push(await mountPlugin(base, { maxBundleBytes: 10 }))
    const service = base.ctx.get('researchReport') as LocalResearchReportService
    const added = await service.addEvidence({
      title: 'too large',
      origin: 'inline:too-large',
      content: '2025 年市场规模为 1,280 亿元。',
    })
    await expect(service.assembleDetailed({
      title: 'Too large',
      topic: 'too-large',
      evidence: [{
        id: added.record.id,
        title: added.record.title,
        origin: added.record.origin,
        content: '2025 年市场规模为 1,280 亿元。',
        capturedAt: added.record.capturedAt,
      }],
      sections: [{ heading: 'Summary', paragraphs: [{ text: 'Summary.' }] }],
      claims: [],
    })).rejects.toThrow(/maxBundleBytes/u)
  })
})
