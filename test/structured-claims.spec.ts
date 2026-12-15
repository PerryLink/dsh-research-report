/**
 * Structured claim annotations: validation, deterministic quantity/range/
 * relation/derived checks, and an end-to-end relation claim that verifies from
 * the structured literal check rather than a number or quoted span.
 * @module dsh-research-report/test/structured-claims.spec
 */

import { readFile } from 'node:fs/promises'
import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import {
  combineStructureOutcome,
  validateClaimStructure,
  verifyClaimStructure,
} from '../src/structured-claims.ts'
import { verifyClaimText } from '../src/verify.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'
import type { ReportManifest } from '../src/assemble.ts'
import type { ClaimStructure } from '../src/service.ts'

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

describe('structured claim validation', () => {
  it('accepts the four documented kinds and rejects malformed structures', () => {
    expect(() => validateClaimStructure({ kind: 'quantity', value: 1280, unit: '亿元', subject: '市场规模' })).not.toThrow()
    expect(() => validateClaimStructure({ kind: 'range', min: 1200, max: 1300, unit: '亿元' })).not.toThrow()
    expect(() => validateClaimStructure({ kind: 'relation', subject: '甲公司', predicate: '收购', object: '乙公司' })).not.toThrow()
    expect(() => validateClaimStructure({ kind: 'derived', operator: 'sum', inputs: [640, 640], value: 1280, unit: '亿元' })).not.toThrow()
    expect(() => validateClaimStructure({ kind: 'quantity', value: Number.NaN })).toThrow(/finite/u)
    expect(() => validateClaimStructure({ kind: 'range', min: 2, max: 1 })).toThrow(/min/u)
    expect(() => validateClaimStructure({ kind: 'relation', subject: '甲', predicate: '', object: '乙' })).toThrow(/subject/u)
    expect(() => validateClaimStructure({ kind: 'derived', operator: 'ratio', inputs: [1, 0], value: 0 })).toThrow(/denominator/u)
    expect(() => validateClaimStructure({ kind: 'derived', operator: 'difference', inputs: [1], value: 0 })).toThrow(/exactly two/u)
    expect(() => validateClaimStructure({ kind: 'derived', operator: 'sum', inputs: [], value: 0 })).toThrow(/non-empty inputs/u)
    expect(() => validateClaimStructure({ kind: 'quantity' })).toThrow(/finite numeric/u)
    expect(() => validateClaimStructure({ kind: 'range', min: 1, max: 2, unit: '' })).toThrow(/unit/u)
    expect(() => validateClaimStructure({ kind: 'quantity', value: 1, subject: '' })).toThrow(/subject/u)
    expect(() => validateClaimStructure({ kind: 'derived', operator: 'nope', inputs: [1], value: 1 })).toThrow(/operator/u)
    expect(() => validateClaimStructure('not an object')).toThrow(/object/u)
    expect(() => validateClaimStructure({ kind: 'unknown' })).toThrow(/unknown/u)
  })
})

describe('structured literal checks', () => {
  const evidence = '市场规模为 1,280 亿元；区间为 1,200 亿元至 1,300 亿元；线上 640 亿元，线下 640 亿元。'

  it('checks a quantity, range, relation, and derived calculation', () => {
    expect(verifyClaimStructure({ kind: 'quantity', value: 1280, unit: '亿元', subject: '市场规模' }, '市场规模为 1,280 亿元', [evidence]).status).toBe('verified')
    expect(verifyClaimStructure({ kind: 'range', min: 1200, max: 1300, unit: '亿元' }, '区间为 1,200 亿元至 1,300 亿元', [evidence]).status).toBe('verified')
    expect(verifyClaimStructure({ kind: 'relation', subject: '甲公司', predicate: '收购', object: '乙公司' }, '甲公司收购乙公司', ['甲公司收购乙公司']).status).toBe('verified')
    const derived: ClaimStructure = { kind: 'derived', operator: 'sum', inputs: [640, 640], value: 1280, unit: '亿元' }
    expect(verifyClaimStructure(derived, '合计为 1,280 亿元', [evidence]).status).toBe('verified')
    expect(verifyClaimStructure({ ...derived, value: 1300 }, '合计为 1,300 亿元', [evidence]).status).toBe('contradicted')
    expect(verifyClaimStructure({ kind: 'quantity', value: 999 }, '市场规模为 999 亿元', [evidence]).status).toBe('unverified')
    expect(verifyClaimStructure({ kind: 'quantity', value: 1280, unit: '美元' }, '市场规模为 1,280 美元', [evidence]).status).toBe('unverified')
    expect(verifyClaimStructure({ kind: 'range', min: 1200, max: 1400 }, '区间为 1,200 至 1,400', [evidence]).status).toBe('unverified')
    expect(verifyClaimStructure({ kind: 'relation', subject: '甲公司', predicate: '收购', object: '丙公司' }, '甲公司收购丙公司', ['甲公司收购乙公司']).status).toBe('unverified')
    expect(verifyClaimStructure({ kind: 'derived', operator: 'difference', inputs: [1280, 640], value: 640, unit: '亿元' }, '差额为 640 亿元', [evidence]).status).toBe('verified')
    expect(verifyClaimStructure({ kind: 'derived', operator: 'product', inputs: [2, 3], value: 6 }, '乘积为 6', ['2 和 3 的乘积为 6']).status).toBe('verified')
    expect(verifyClaimStructure({ kind: 'derived', operator: 'ratio', inputs: [6, 3], value: 2 }, '比值为 2', ['6 除以 3 为 2']).status).toBe('verified')
    expect(verifyClaimStructure({ kind: 'derived', operator: 'product', inputs: [2, 3], value: 5 }, '乘积为 5', ['2 3 5']).status).toBe('contradicted')
    expect(verifyClaimStructure({ kind: 'unknown' } as never, 'text', ['text']).status).toBe('unverified')
  })

  it('lets a verified relation satisfy the no-number/no-quote byte check', () => {
    const byte = verifyClaimText('甲公司收购乙公司', ['甲公司收购乙公司'])
    expect(byte.status).toBe('unverified')
    const combined = combineStructureOutcome(byte, {
      status: 'verified',
      note: 'structured relation check passed',
    })
    expect(combined.status).toBe('verified')
    const verifiedByte = verifyClaimText('市场规模为 1,280 亿元', ['市场规模为 1,280 亿元'])
    const failedStructure = combineStructureOutcome(verifiedByte, { status: 'unverified', note: 'missing' })
    expect(failedStructure.status).toBe('unverified')
    expect(failedStructure.note).toContain('missing')
  })
})

describe('structured claim through research_report', () => {
  it('verifies a relation claim and records the structure in the manifest', async () => {
    const base = await mountBase('structured-claim-integration')
    bases.push(base)
    fibers.push(await mountPlugin(base))
    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'inline:acquisition',
      content: '甲公司收购乙公司，交易金额为 10 亿元。',
      title: '收购快照',
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
      topic: '结构化 claim',
      sections: [{ heading: '交易', paragraphs: [{ text: '甲公司收购乙公司。', claimIds: ['c1'] }] }],
      claims: [{
        id: 'c1',
        text: '甲公司收购乙公司',
        evidenceIds: [added.evidenceId],
        structure: { kind: 'relation', subject: '甲公司', predicate: '收购', object: '乙公司' },
      }],
      evidenceRefs: [added.evidenceId],
    }))
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    expect(sealed.verdicts.find(verdict => verdict.claimId === 'c1')?.status).toBe('verified')
    const manifest = JSON.parse(await readFile(sealed.manifestFile, 'utf8')) as ReportManifest
    expect(manifest.claims[0]?.structure).toEqual({ kind: 'relation', subject: '甲公司', predicate: '收购', object: '乙公司' })
  })
})
