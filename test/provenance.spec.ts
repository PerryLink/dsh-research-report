/**
 * Provenance tests: caller-supplied content is marked `originUnverified` on
 * the evidence and every bound verdict, and captured content (ctx.web fetch or
 * workspace file read) is marked `originVerified`. The markers must surface in
 * the report appendix, the manifest, and the machine-check note.
 * @module dsh-research-report/test/provenance.spec
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import WebRuntime from '@deepseek-ai/dsh-web'
import type { WebFetchProvider } from '@deepseek-ai/dsh-web'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import type { LocalResearchReportService } from '../src/provider-local.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'
import type { ReportManifest } from '../src/assemble.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

/** Type-narrow a successful tool value. */
function valueOf<T>(result: { isError: boolean; value?: unknown }): T {
  if (result.isError) throw new Error('tool execution failed unexpectedly')
  return result.value as T
}

/** Mount a base (plus the real web seam when requested) and the plugin. */
async function setup(sessionId: string, withWeb = false): Promise<BaseHarness> {
  const base = await mountBase(sessionId)
  bases.push(base)
  if (withWeb) fibers.push(await base.ctx.plugin(WebRuntime))
  fibers.push(await mountPlugin(base))
  return base
}

/** Seal a one-claim report over one evidence id. */
async function sealClaim(base: BaseHarness, evidenceId: string, claimText: string): Promise<ResearchReportValue> {
  return valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
    topic: '来源核查',
    sections: [{ heading: '市场规模', paragraphs: [{ text: `${claimText}。`, claimIds: ['c1'] }] }],
    claims: [{ id: 'c1', text: claimText, evidenceIds: [evidenceId] }],
    evidenceRefs: [evidenceId],
  }))
}

describe('caller-supplied content (origin unverified)', () => {
  it('marks the evidence, verdict, report, manifest, and machine check', async () => {
    const base = await setup('provenance-inline')
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'https://www.gov.cn/example',
      content: '2025 年市场规模为 1,280 亿元。',
      title: '自造来源快照',
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.originUnverified).toBe(true)
    expect(added.originVerified).toBeUndefined()

    const sealed = await sealClaim(base, added.evidenceId, '市场规模为 1,280 亿元')
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    const c1 = sealed.verdicts.find(verdict => verdict.claimId === 'c1')
    // The byte check still passes; the provenance caveat is a separate marker,
    // never an `originVerified` claim.
    expect(c1?.status).toBe('verified')
    expect(c1?.originUnverified).toBe(true)
    expect(c1?.originUnverifiedEvidenceIds).toEqual([added.evidenceId])
    expect(c1?.note).toContain('origin unverified')

    const report = await readFile(sealed.reportFile, 'utf8')
    expect(report).toContain('Evidence provenance: 0 origin-verified / 1 caller-supplied')
    expect(report).toContain('⚠️ origin UNVERIFIED')

    const manifest = JSON.parse(await readFile(sealed.manifestFile, 'utf8')) as ReportManifest
    expect(manifest.evidence[0]?.originUnverified).toBe(true)
    expect(manifest.evidence[0]?.originVerified).toBeUndefined()
    expect(manifest.verdicts[0]?.originUnverified).toBe(true)

    const note = await readFile(path.join(sealed.reportDir, 'verifier-note.md'), 'utf8')
    expect(note).toContain('Evidence origin provenance: 0 origin-verified / 1 caller-supplied')
    expect(note).toContain('origin UNVERIFIED')
  })

  it('marks evidence registered through the frozen assemble request as origin-unverified', async () => {
    const base = await setup('provenance-assemble')
    const service = base.ctx.get('researchReport') as LocalResearchReportService
    const detail = await service.assembleDetailed({
      title: 'Assemble provenance',
      topic: 'assemble-provenance',
      evidence: [{
        id: 'ev-inline',
        title: 'caller snapshot',
        origin: 'https://www.gov.cn/example',
        content: '2025 年市场规模为 1,280 亿元。',
        capturedAt: '2026-12-09T00:00:00.000Z',
      }],
      sections: [{ heading: '市场规模', paragraphs: [{ text: '市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
      claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: ['ev-inline'] }],
    })
    expect(detail.verdicts[0]?.status).toBe('verified')
    expect(detail.verdicts[0]?.originUnverified).toBe(true)
    const manifest = JSON.parse(await readFile(path.join(detail.reportDir, 'manifest.json'), 'utf8')) as ReportManifest
    expect(manifest.evidence[0]?.originUnverified).toBe(true)
  })
})

describe('captured content (origin verified)', () => {
  it('marks a URL snapshot captured through ctx.web as origin-verified', async () => {
    const base = await setup('provenance-fetch', true)
    const provider: WebFetchProvider = {
      id: 'provenance-fetch',
      available: () => true,
      async fetch(request) {
        return {
          url: request.url,
          statusCode: 200,
          body: { kind: 'text', content: '2025 年市场规模为 1,280 亿元。' },
          truncated: false,
        }
      },
    }
    base.ctx.web.registerFetchProvider(provider)

    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', { origin: 'https://example.com/market' }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.originVerified).toBe(true)
    expect(added.originUnverified).toBeUndefined()

    const sealed = await sealClaim(base, added.evidenceId, '市场规模为 1,280 亿元')
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    const c1 = sealed.verdicts.find(verdict => verdict.claimId === 'c1')
    expect(c1?.status).toBe('verified')
    expect(c1?.originUnverified).toBeUndefined()
    expect(c1?.note).not.toContain('origin unverified')

    const report = await readFile(sealed.reportFile, 'utf8')
    expect(report).toContain('Evidence provenance: 1 origin-verified / 0 caller-supplied')
    expect(report).toContain('✅ origin verified')

    const note = await readFile(path.join(sealed.reportDir, 'verifier-note.md'), 'utf8')
    expect(note).toContain('Evidence origin provenance: 1 origin-verified / 0 caller-supplied')
    expect(note).not.toContain('origin UNVERIFIED')
  })
})
