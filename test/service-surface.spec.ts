/**
 * Sibling-service surface: the additive API version and the optional-session
 * methods are callable directly through ctx.researchReport, independently of
 * the model tools.
 * @module dsh-research-report/test/service-surface.spec
 */

import { afterEach, describe, expect, it } from 'vitest'
import { mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import { RESEARCH_REPORT_SIBLING_API_VERSION } from '../src/service.ts'
import type { LocalResearchReportService } from '../src/provider-local.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

describe('ctx.researchReport sibling surface', () => {
  it('exposes version 2 and the session-aware additive methods', async () => {
    const base = await mountBase('service-surface')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const service = base.ctx.get('researchReport') as LocalResearchReportService
    expect(RESEARCH_REPORT_SIBLING_API_VERSION).toBe('2')
    expect(service.apiVersion).toBe('2')
    expect(typeof service.assemble).toBe('function')

    const added = await service.addEvidence({
      title: 'sibling evidence',
      origin: 'inline:sibling',
      content: 'sibling path evidence 42',
    }, base.session)
    expect(added.record.id).toMatch(/^ev-[0-9a-f]{12}$/u)
    expect(await service.getEvidence(added.record.id, base.session)).toMatchObject({ id: added.record.id, integrity: 'ok' })
    expect(await service.readEvidenceContent(added.record.id, base.session)).toEqual({
      content: 'sibling path evidence 42',
      integrity: 'ok',
    })
    expect(await service.listClaims(base.session)).toEqual([])
    expect(await service.summarize(base.session)).toMatchObject({ evidenceCount: 1, claimCount: 0 })
  })
})
