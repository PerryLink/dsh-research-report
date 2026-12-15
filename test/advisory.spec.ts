/**
 * Advisory review is non-authoritative and separate: the prompt is bounded,
 * model output is whitelisted, the advisory file is written by a post-seal job,
 * and it never enters the manifest, seal, or deterministic ok. Missing routes
 * and missing services fail closed into an explicit skipped advisory file.
 * @module dsh-research-report/test/advisory.spec
 */

import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import { buildAdvisoryPrompt, parseAdvisoryOutput } from '../src/advisory.ts'
import type { AdvisoryReview } from '../src/advisory.ts'
import { resolveAdvisoryRoute, runAdvisoryCall } from '../src/advisory-model.ts'
import type { EvidenceAddValue } from '../src/tools/evidence-add.ts'
import type { ResearchReportValue } from '../src/tools/research-report.ts'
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

async function sealReport(base: BaseHarness): Promise<ResearchReportValue> {
  const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
    origin: 'inline:advisory',
    content: '2025 年市场规模为 1,280 亿元。',
    title: 'advisory evidence',
  }))
  if (!added.ok) throw new Error(added.error.message)
  return valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
    topic: 'advisory 测试',
    sections: [{ heading: '市场规模', paragraphs: [{ text: '市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
    claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: [added.evidenceId] }],
    evidenceRefs: [added.evidenceId],
  }))
}

describe('advisory prompt and output parsing', () => {
  it('caps the prompt and reports truncation', () => {
    const prompt = buildAdvisoryPrompt({
      reportText: 'x'.repeat(10_000),
      sealHash: 'a'.repeat(64),
      claims: [{ id: 'c1', text: 'claim', status: 'verified' }],
      maxInputBytes: 1000,
    })
    expect(prompt.bytes).toBeLessThanOrEqual(1000)
    expect(prompt.truncated).toBe(true)
    expect(prompt.text).toContain('[TRUNCATED')
    expect(prompt.text).toContain('c1')
  })

  it('parses fenced JSON and drops unknown or malformed findings', () => {
    const parsed = parseAdvisoryOutput(
      '```json\n{"summary":" overall ","findings":[{"claimId":"c1","assessment":"concern","note":"scope"},{"claimId":"unknown","assessment":"concern","note":"x"},{"claimId":"c1","assessment":"bogus","note":"x"}]}\n```',
      new Set(['c1']),
    )
    expect(parsed.status).toBe('completed')
    expect(parsed.summary).toBe('overall')
    expect(parsed.findings).toEqual([{ claimId: 'c1', assessment: 'concern', note: 'scope' }])
    expect(parsed.droppedFindings).toBe(2)
    expect(parseAdvisoryOutput('not json', new Set(['c1'])).status).toBe('unparsed')
  })

  it('rejects non-object / wrong-shaped output and bounds findings', () => {
    expect(parseAdvisoryOutput('[]', new Set(['c1'])).status).toBe('unparsed')
    expect(parseAdvisoryOutput('{"summary":1}', new Set(['c1'])).status).toBe('unparsed')
    expect(parseAdvisoryOutput('{"findings":{}}', new Set(['c1'])).status).toBe('unparsed')
    expect(parseAdvisoryOutput('{"findings":[1,{"claimId":"c1","assessment":"concern","note":"ok"}]}', new Set(['c1']))).toMatchObject({
      status: 'completed',
      droppedFindings: 1,
      findings: [{ claimId: 'c1', assessment: 'concern', note: 'ok' }],
    })
    const many = JSON.stringify({
      findings: Array.from({ length: 25 }, () => ({ claimId: 'c1', assessment: 'concern', note: 'x' })),
    })
    const parsed = parseAdvisoryOutput(many, new Set(['c1']))
    expect(parsed.findings).toHaveLength(20)
    expect(parsed.droppedFindings).toBe(5)
  })

  it('handles an empty claim list and a tiny input cap', () => {
    const prompt = buildAdvisoryPrompt({
      reportText: '',
      sealHash: 'a'.repeat(64),
      claims: [],
      maxInputBytes: 100,
    })
    expect(prompt.bytes).toBeLessThanOrEqual(100)
    expect(prompt.truncated).toBe(true)
  })
})

describe('advisory model bridge', () => {
  it('captures a session request-header route before any fallback', () => {
    const session = {
      id: 's1',
      requestHeader: () => ({ config: { provider: 'header-provider', model: 'header-model' } }),
    } as never
    expect(resolveAdvisoryRoute({ get: () => undefined } as never, session)).toEqual({
      provider: 'header-provider',
      model: 'header-model',
    })
    const noRoute = { id: 's2', requestHeader: () => undefined } as never
    expect(resolveAdvisoryRoute({ get: () => undefined } as never, noRoute)).toBeUndefined()
  })

  it('collects text and rejects missing llm / missing finish / error finish', async () => {
    const prompt = 'prompt'
    const makeCtx = (stream: () => AsyncIterable<unknown>) => ({
      get: (name: string) => name === 'llm'
        ? { prepareCall: async (config: unknown) => ({ config, stream }) }
        : undefined,
    } as never)
    const signal = new AbortController().signal
    await expect(runAdvisoryCall(makeCtx(function* () {} as never), { provider: 'p', model: 'm' }, prompt, { maxOutputTokens: 8, signal })).rejects.toThrow(/finish/u)
    await expect(runAdvisoryCall({ get: () => undefined } as never, { provider: 'p', model: 'm' }, prompt, { maxOutputTokens: 8, signal })).rejects.toThrow(/ctx.llm/u)

    const errorStream = async function* () {
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'E', message: 'bad' } } }
    }
    await expect(runAdvisoryCall(makeCtx(errorStream), { provider: 'p', model: 'm' }, prompt, { maxOutputTokens: 8, signal })).rejects.toThrow(/bad/u)

    const goodStream = async function* () {
      yield { type: 'text-delta', index: 0, text: 'ok' }
      yield { type: 'finish', reason: { kind: 'stop' } }
    }
    await expect(runAdvisoryCall(makeCtx(goodStream), { provider: 'p', model: 'm' }, prompt, { maxOutputTokens: 8, signal })).resolves.toEqual({ text: 'ok', finishKind: 'stop' })
  })
})

describe('advisory job', () => {
  it('writes advisory-review.json without changing the seal and verifies alongside it', async () => {
    const base = await mountBase('advisory-job')
    bases.push(base)
    const calls: unknown[] = []
    const fakeLlm = {
      prepareCall: async (config: unknown) => ({
        config,
        stream(options: unknown) {
          calls.push(options)
          return (async function* () {
            yield {
              type: 'text-delta',
              index: 0,
              text: JSON.stringify({
                summary: 'scope needs care',
                findings: [
                  { claimId: 'c1', assessment: 'concern', note: 'check the unit scope' },
                  { claimId: 'unknown', assessment: 'concern', note: 'drop me' },
                ],
              }),
            }
            yield { type: 'finish', reason: { kind: 'stop' } }
          })()
        },
      }),
    }
    base.ctx.provide('llm', fakeLlm as never)
    base.ctx.provide('agents', {
      get: (id: string) => id === base.session.id
        ? { model: { current: () => ({ provider: 'fake-provider', model: 'fake-model' }) } }
        : undefined,
    } as never)
    fibers.push(await mountPlugin(base, {
      advisoryEnabled: true,
      advisoryTimeoutMs: 5000,
      advisoryMaxInputBytes: 65536,
      advisoryMaxOutputTokens: 256,
    }))
    const sealed = await sealReport(base)
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    expect(sealed.advisoryFile).toBeDefined()
    const review = await vi.waitFor(async () => {
      const parsed = JSON.parse(await readFile(sealed.advisoryFile!, 'utf8')) as AdvisoryReview
      if (parsed.status !== 'completed') throw new Error('advisory job still pending')
      return parsed
    }, { timeout: 5000, interval: 25 })
    expect(review.schema).toBe('dsh-research-report/advisory@v1')
    expect(review.layer).toBe('advisory')
    expect(review.authority).toBe('non-authoritative-model-opinion')
    expect(review.sealHash).toBe(sealed.sealHash)
    expect(review.model).toEqual({ provider: 'fake-provider', model: 'fake-model' })
    expect(review.findings).toEqual([{ claimId: 'c1', assessment: 'concern', note: 'check the unit scope' }])
    expect(review.droppedFindings).toBe(1)
    expect(review.input?.bytes).toBeLessThanOrEqual(65536)
    expect(calls).toHaveLength(1)

    const manifestText = await readFile(sealed.manifestFile, 'utf8')
    const manifest = JSON.parse(manifestText) as { files?: Array<{ path: string }>; advisory?: unknown }
    expect(manifest.advisory).toBeUndefined()
    expect((manifest.files ?? []).some(file => file.path === 'advisory-review.json')).toBe(false)

    const service = base.ctx.get('researchReport') as LocalResearchReportService
    const verification = await service.verifySealedReport(sealed.reportDir, sealed.sealHash)
    expect(verification.ok).toBe(true)
    expect(verification.unexpectedFiles).toEqual([])

    const cli = path.resolve(import.meta.dirname, '..', 'src', 'cli.ts')
    const stdout = execFileSync(process.execPath, [
      cli,
      '--report',
      sealed.reportDir,
      '--seal',
      sealed.sealHash,
    ], {
      cwd: path.resolve(import.meta.dirname, '..'),
      encoding: 'utf8',
    })
    const envelope = JSON.parse(stdout) as {
      ok: boolean
      advisory?: { status: string; findings?: number; stale?: boolean }
    }
    expect(envelope.ok).toBe(true)
    expect(envelope.advisory).toMatchObject({ status: 'completed', findings: 1, stale: false })
  })

  it('writes an explicit skipped file when ctx.llm is absent', async () => {
    const base = await mountBase('advisory-skipped')
    bases.push(base)
    base.ctx.provide('agents', {
      get: (id: string) => id === base.session.id
        ? { model: { current: () => ({ provider: 'fake-provider', model: 'fake-model' }) } }
        : undefined,
    } as never)
    fibers.push(await mountPlugin(base, { advisoryEnabled: true }))
    const sealed = await sealReport(base)
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    expect(sealed.advisoryFile).toBeDefined()
    const review = JSON.parse(await readFile(sealed.advisoryFile!, 'utf8')) as AdvisoryReview
    expect(review.status).toBe('skipped')
    expect(review.error?.code).toBe('LLM_UNAVAILABLE')
  })

  it('records a failed advisory call without affecting the seal', async () => {
    const base = await mountBase('advisory-failed-call')
    bases.push(base)
    base.ctx.provide('agents', {
      get: (id: string) => id === base.session.id
        ? { model: { current: () => ({ provider: 'fake-provider', model: 'fake-model' }) } }
        : undefined,
    } as never)
    base.ctx.provide('llm', {
      prepareCall: async (config: unknown) => ({
        config,
        stream: () => (async function* () {
          yield { type: 'finish', reason: { kind: 'error', failure: { code: 'X', message: 'boom' } } }
        })(),
      }),
    } as never)
    fibers.push(await mountPlugin(base, { advisoryEnabled: true, advisoryTimeoutMs: 5000 }))
    const sealed = await sealReport(base)
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    const review = await vi.waitFor(async () => {
      const parsed = JSON.parse(await readFile(sealed.advisoryFile!, 'utf8')) as AdvisoryReview
      if (parsed.status === 'completed') throw new Error('advisory should not complete')
      return parsed
    }, { timeout: 5000, interval: 25 })
    expect(review.status).toBe('failed')
    expect(review.error?.message).toContain('boom')
    const service = base.ctx.get('researchReport') as LocalResearchReportService
    expect((await service.verifySealedReport(sealed.reportDir, sealed.sealHash)).ok).toBe(true)
  })

  it('records an explicit skip when no model route can be captured', async () => {
    const base = await mountBase('advisory-no-route')
    bases.push(base)
    fibers.push(await mountPlugin(base, { advisoryEnabled: true }))
    const sealed = await sealReport(base)
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    const review = JSON.parse(await readFile(sealed.advisoryFile!, 'utf8')) as AdvisoryReview
    expect(review.status).toBe('skipped')
    expect(review.error?.code).toBe('NO_MODEL_ROUTE')
  })
})
