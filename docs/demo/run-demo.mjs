#!/usr/bin/env node
/**
 * Minimal, model-free demo of dsh-research-report.
 *
 * It mounts the real plugin in a real Cordis context (the same services the
 * host provides), calls the real `evidence_add` / `research_report` /
 * `ledger_query` tools through the real tool runtime, and leaves the sealed
 * report directory on disk for `dsh-research-verify`.
 *
 * Requirements: `pnpm install` and a prior `pnpm build` in the repository root.
 * Nothing here calls a model, the network, or the user's ~/.dsh.
 */
import { Context } from '@deepseek-ai/cordis'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSessionHeader, checkSessionLog, SessionId } from '@deepseek-ai/dsh-session'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionStore from '@deepseek-ai/dsh-session-store'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { LocalJobRegistry } from '@deepseek-ai/dsh-jobs-local'
import * as researchReport from '../../lib/index.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const root = await mkdtemp(path.join(tmpdir(), 'rr-demo-'))

// --- real host services (mirrors test/harness.ts; no hand-written mocks) ---
const ctx = new Context()
await ctx.plugin(PersistedSessionDataService)
await ctx.plugin(SessionStore)
await ctx.plugin(SessionProjectionRegistry)
const sessionId = SessionId('rr-demo')
const data = new ArraySessionData(
  checkSessionLog(sessionId, buildSessionHeader(sessionId), undefined, undefined, 'snapshot'),
  ctx.sessionData,
)
const session = ctx.sessions.prepare(data, { mode: 'create' })
ctx.effect(function* () {
  yield ctx.sessions.enter(session)
  ctx.sessions.announce(session)
}, 'rr-demo: createSession')
await ctx.plugin(SystemPrompt, { personaPrefix: '' })
await ctx.plugin(ToolRuntime)
await ctx.plugin(NativeToolRegistry)
await ctx.plugin(LocalJobRegistry, { maxConcurrentJobsPerOwner: 10 })
ctx.jobs.attachController('rr-demo')

const fiber = await ctx.plugin(researchReport, {
  ledgerRoot: path.join(root, 'ledger'),
  reportRoot: path.join(root, 'reports'),
  workspaceRoot: REPO,
})

const agent = { id: session.id, session, status: 'idle', options: {}, reserveTurnAdmission: () => () => undefined }
let seq = 0
async function callTool(name, args) {
  seq += 1
  const batch = await ctx.tools.execute({
    calls: [{ type: 'tool-call', id: `rr-demo-${seq}`, name, arguments: JSON.stringify(args) }],
    agent,
    signal: new AbortController().signal,
  })
  const outcome = batch.results[0]
  if (outcome === undefined) throw new Error(`no result for ${name}`)
  if (outcome.result.isError) {
    const text = outcome.result.content.map(block => ('text' in block ? block.text : '')).join('')
    throw new Error(`${name} failed: ${text}`)
  }
  return outcome.result.value
}

// --- input: three committed, clearly fictional workspace fixtures -------------
const sources = [
  { origin: 'fixtures/market-size.md', title: '示例市场规模快照' },
  { origin: 'fixtures/growth.md', title: '示例增长率快照' },
  { origin: 'fixtures/players.md', title: '示例厂商快照' },
]
const evidenceIds = []
for (const source of sources) {
  const added = await callTool('evidence_add', source)
  evidenceIds.push(added.evidenceId)
  console.log(`evidence_add ${source.origin}: ${added.evidenceId} sha256=${added.hash.slice(0, 12)}… originVerified=${added.originVerified === true}`)
}

// --- the research question: 2025 size, growth, and top-three share ----------
const request = {
  topic: '示例行业市场规模与增长率',
  title: '示例行业市场规模与增长率（3 分钟演示）',
  sections: [
    {
      heading: '市场规模',
      paragraphs: [{ text: '2025 年全球示例行业市场规模为 1,280 亿元。', claimIds: ['c-size'] }],
    },
    {
      heading: '增长率',
      paragraphs: [{ text: '2025 年同比增长率为 11.3%。', claimIds: ['c-growth'] }],
    },
    {
      heading: '竞争格局',
      paragraphs: [{ text: '前三厂商合计占比为 57%。', claimIds: ['c-share'] }],
    },
  ],
  claims: [
    { id: 'c-size', text: '市场规模为 1,280 亿元', evidenceIds: [evidenceIds[0]] },
    { id: 'c-growth', text: '同比增长率为 11.3%', evidenceIds: [evidenceIds[1]] },
    { id: 'c-share', text: '前三厂商合计占比为 57%', evidenceIds: [evidenceIds[2]] },
  ],
  evidenceRefs: evidenceIds,
}

const sealed = await callTool('research_report', request)
console.log(`research_report kind=${sealed.kind}`)
console.log(`reportDir: ${sealed.reportDir}`)
console.log(`seal (sha256 of manifest.json): ${sealed.sealHash}`)
console.log(`counts: ${JSON.stringify(sealed.counts)}`)
console.log(`verdicts: ${JSON.stringify(sealed.verdicts.map(v => ({ claimId: v.claimId, status: v.status })))}`)

const summary = await callTool('ledger_query', {})
console.log(`ledger: ${JSON.stringify({ evidence: summary.evidenceCount ?? summary.evidence, claims: summary.claimCount ?? summary.claims, tampered: summary.tamperedCount })}`)

const report = await readFile(path.join(sealed.reportDir, 'report.md'), 'utf8')
console.log('\n--- report.md: claim verification table ---')
for (const line of report.split('\n')) {
  if (line.includes('| c-') || line.includes('封存') || line.includes('seal')) console.log(line)
}

console.log('\nNext (independent verifier, no plugin, no network, no model):')
console.log(`  node ${path.join(REPO, 'lib', 'cli.js')} --report "${sealed.reportDir}" --seal ${sealed.sealHash}`)
console.log(`Workspace/demo root: ${root}`)

// Let the post-seal verifier job (if any) settle, then release the plugin.
await new Promise(resolve => setTimeout(resolve, 1000))
await fiber.dispose()
