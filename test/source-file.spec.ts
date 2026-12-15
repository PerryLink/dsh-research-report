/**
 * Binary/Office source sidecar: evidence_add preserves original bytes in the
 * ledger blob CAS and seals sourceFile metadata while claims bind the supplied
 * text projection. No text projection fails closed; missing/tampered source
 * blobs are reported by the deterministic verifier when the ledger is present.
 * @module dsh-research-report/test/source-file.spec
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import { sha256OfBytes } from '../src/ledger.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'
import type { ReportManifest } from '../src/assemble.ts'
import type { LocalResearchReportService } from '../src/provider-local.ts'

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

describe('preserved source files', () => {
  it('stores original bytes, records sourceFile metadata, and verifies the blob with the ledger', async () => {
    const base = await mountBase('source-file')
    bases.push(base)
    const workspace = path.join(base.root, 'workspace')
    await mkdir(workspace, { recursive: true })
    const original = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x00, 0x31, 0x32, 0x38, 0x30])
    await writeFile(path.join(workspace, 'report.pdf'), original)
    fibers.push(await mountPlugin(base, { workspaceRoot: workspace }))

    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'report.pdf',
      content: 'PDF 提取文本：市场规模为 1,280 亿元。',
      sourceFile: 'report.pdf',
      title: 'PDF 原文与文本投影',
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.sourceFile).toEqual({
      path: 'report.pdf',
      sha256: sha256OfBytes(original),
      bytes: original.byteLength,
      mediaType: 'application/pdf',
    })
    const blob = await readFile(path.join(base.root, 'ledger', 'blobs', added.sourceFile!.sha256))
    expect(blob.equals(original)).toBe(true)

    const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
      topic: 'PDF 证据',
      sections: [{ heading: '市场规模', paragraphs: [{ text: '市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
      claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: [added.evidenceId] }],
      evidenceRefs: [added.evidenceId],
    }))
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    const manifest = JSON.parse(await readFile(sealed.manifestFile, 'utf8')) as ReportManifest
    expect(manifest.evidence[0]?.sourceFile).toEqual(added.sourceFile)

    const service = base.ctx.get('researchReport') as LocalResearchReportService
    const verification = await service.verifySealedReport(sealed.reportDir, sealed.sealHash)
    expect(verification.ok).toBe(true)
    expect(verification.sourceFilesChecked).toBe(1)
    expect(verification.sourceFilesMatched).toBe(1)

    // A tampered source blob is still detected; the claims' text snapshot is
    // unchanged, but the source sidecar no longer matches its sealed metadata.
    await writeFile(path.join(base.root, 'ledger', 'blobs', added.sourceFile!.sha256), Buffer.from('tampered'))
    const tampered = await service.verifySealedReport(sealed.reportDir, sealed.sealHash)
    expect(tampered.ok).toBe(false)
    expect(tampered.sourceFilesMatch).toBe(false)
    expect(tampered.sourceProblems.some(problem => problem.includes('tampered'))).toBe(true)
  })

  it('fails closed when sourceFile has no text projection', async () => {
    const base = await mountBase('source-file-no-text')
    bases.push(base)
    const workspace = path.join(base.root, 'workspace')
    await mkdir(workspace, { recursive: true })
    await writeFile(path.join(workspace, 'binary.bin'), Buffer.from([0, 1, 2]))
    fibers.push(await mountPlugin(base, { workspaceRoot: workspace }))
    const result = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'binary.bin',
      sourceFile: 'binary.bin',
      title: 'no projection',
    }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('SOURCE_TEXT_REQUIRED')
  })

  it('refuses an oversized or escaping source file', async () => {
    const base = await mountBase('source-file-bounds')
    bases.push(base)
    const workspace = path.join(base.root, 'workspace')
    await mkdir(workspace, { recursive: true })
    await writeFile(path.join(workspace, 'big.bin'), Buffer.alloc(10))
    fibers.push(await mountPlugin(base, { workspaceRoot: workspace, maxSourceFileBytes: 4 }))
    const big = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'big.bin',
      content: '投影文本',
      sourceFile: 'big.bin',
    }))
    expect(big.ok).toBe(false)
    if (!big.ok) expect(big.error.code).toBe('SOURCE_FILE_TOO_LARGE')

    const escaped = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'outside',
      content: '投影文本',
      sourceFile: '../outside.bin',
    }))
    expect(escaped.ok).toBe(false)
    if (!escaped.ok) expect(escaped.error.code).toBe('SOURCE_FILE_OUTSIDE_WORKSPACE')

    const missing = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'missing.bin',
      content: '投影文本',
      sourceFile: 'missing.bin',
    }))
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.error.code).toBe('SOURCE_FILE_UNREADABLE')
  })
})
