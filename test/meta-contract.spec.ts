/**
 * The `tool/result.meta` projection is a declared sibling surface (see the
 * module doc in `src/service.ts`): the two absolute artifact paths plus the
 * additive `kind`, `sealHash`, and `counts` fields, present only for a sealed
 * result. An out-of-tree consumer joins `tool/call` to `tool/result` and cannot
 * reproduce our cwd resolution, so a silent rename here would break it with no
 * CI signal on either side; the browser card reads the same projection.
 * @module dsh-research-report/test/meta-contract.spec
 */

import { describe, expect, it } from 'vitest'
import { sealedMeta } from '../src/tools/research-report.ts'
import path from 'node:path'

describe('sibling meta projection', () => {
  it('exposes the absolute artifact paths plus additive countable seal fields', () => {
    const value = {
      reportFile: path.resolve('/w/sealed/report.md'),
      manifestFile: path.resolve('/w/sealed/manifest.json'),
      sealHash: 'a'.repeat(64),
      counts: { verified: 1, unverified: 2, contradicted: 3, insufficient: 4, disproven: 5 },
    }
    const meta = sealedMeta(value as never)

    expect(Object.keys(meta).sort()).toEqual(['counts', 'kind', 'manifestFile', 'reportFile', 'sealHash'])
    expect(meta.kind).toBe('sealed')
    expect(meta.sealHash).toBe('a'.repeat(64))
    expect(meta.counts).toEqual({ verified: 1, unverified: 2, contradicted: 3, insufficient: 4, disproven: 5 })
    expect(path.isAbsolute(meta.reportFile)).toBe(true)
    expect(path.isAbsolute(meta.manifestFile)).toBe(true)
    expect(path.basename(meta.reportFile)).toBe('report.md')
    expect(path.basename(meta.manifestFile)).toBe('manifest.json')
  })
})
