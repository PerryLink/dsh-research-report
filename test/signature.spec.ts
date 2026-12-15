/**
 * Optional detached Ed25519 attestation: sealing signs the exact manifest
 * bytes into signature.json, the deterministic seal is untouched, and the pure
 * verifier rejects a tampered manifest, signature, or wrong public key.
 * @module dsh-research-report/test/signature.spec
 */

import { generateKeyPairSync } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { executeTool, mountBase, mountPlugin, unmountBase, type BaseHarness } from './harness.ts'
import { sha256Of } from '../src/ledger.ts'
import { signManifestText, verifyManifestSignature } from '../src/signature.ts'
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

describe('detached Ed25519 signature', () => {
  it('signs manifest bytes and rejects tampered inputs or a wrong key', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const manifestText = '{"schema":"example","value":1}\n'
    const signed = signManifestText(manifestText, privatePem, '2026-12-15T00:00:00.000Z')
    expect(signed.file.sealHash).toBe(sha256Of(manifestText))

    const good = verifyManifestSignature(manifestText, signed.text, publicPem)
    expect(good.ok).toBe(true)
    expect(good.sealHashMatches).toBe(true)
    expect(good.keyFingerprint).toBe(signed.file.keyFingerprint)

    const tamperedManifest = verifyManifestSignature(`${manifestText} `, signed.text, publicPem)
    expect(tamperedManifest.ok).toBe(false)
    expect(tamperedManifest.reason).toContain('sealHash')

    const tamperedSignature = verifyManifestSignature(
      manifestText,
      signed.text.replace(/"signature": "[A-Za-z0-9+/=]+"/u, `"signature": "${Buffer.alloc(64, 7).toString('base64')}"`),
      publicPem,
    )
    expect(tamperedSignature.ok).toBe(false)

    const other = generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const wrongKey = verifyManifestSignature(manifestText, signed.text, other)
    expect(wrongKey.ok).toBe(false)
    expect(wrongKey.reason).toContain('fingerprint')
  })

  it('rejects malformed documents, wrong key types, and non-Ed25519 keys', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const manifestText = '{"schema":"example"}\n'
    expect(verifyManifestSignature(manifestText, 'not json', publicPem).ok).toBe(false)
    expect(verifyManifestSignature(manifestText, '[]', publicPem).ok).toBe(false)
    const signed = signManifestText(manifestText, privatePem)
    const parsed = JSON.parse(signed.text) as Record<string, unknown>
    const wrongSchema = JSON.stringify({ ...parsed, schema: 'wrong' })
    expect(verifyManifestSignature(manifestText, wrongSchema, publicPem).ok).toBe(false)
    const wrongSeal = JSON.stringify({ ...parsed, sealHash: '0'.repeat(64) })
    expect(verifyManifestSignature(manifestText, wrongSeal, publicPem).ok).toBe(false)
    expect(verifyManifestSignature(manifestText, signed.text, 'not a key').ok).toBe(false)

    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const rsaPublicPem = rsa.publicKey.export({ type: 'spki', format: 'pem' }).toString()
    expect(verifyManifestSignature(manifestText, signed.text, rsaPublicPem).ok).toBe(false)
    expect(() => signManifestText(manifestText, rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString())).toThrow(/Ed25519/u)
  })

  it('writes signature.json during sealing without changing the deterministic manifest/seal', async () => {
    const base = await mountBase('signature-seal')
    bases.push(base)
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const keyPath = path.join(base.root, 'signing-key.pem')
    await writeFile(keyPath, privateKey.export({ type: 'pkcs8', format: 'pem' }), 'utf8')
    fibers.push(await mountPlugin(base, { signingKeyPath: keyPath }))

    const added = valueOf<EvidenceAddValue>(await executeTool(base, 'evidence_add', {
      origin: 'inline:signature',
      content: '2025 年市场规模为 1,280 亿元。',
      title: '签名证据',
    }))
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const sealed = valueOf<ResearchReportValue>(await executeTool(base, 'research_report', {
      topic: '签名测试',
      sections: [{ heading: '市场规模', paragraphs: [{ text: '市场规模为 1,280 亿元。', claimIds: ['c1'] }] }],
      claims: [{ id: 'c1', text: '市场规模为 1,280 亿元', evidenceIds: [added.evidenceId] }],
      evidenceRefs: [added.evidenceId],
    }))
    expect(sealed.kind).toBe('sealed')
    if (sealed.kind !== 'sealed') return
    expect(sealed.signatureFile).toBe(path.join(sealed.reportDir, 'signature.json'))
    const manifestText = await readFile(sealed.manifestFile, 'utf8')
    const signatureText = await readFile(sealed.signatureFile!, 'utf8')
    expect(JSON.parse(manifestText) as unknown).not.toHaveProperty('signature')
    expect((JSON.parse(manifestText) as { files: Array<{ path: string }> }).files.map(file => file.path)).not.toContain('signature.json')
    const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const verified = verifyManifestSignature(manifestText, signatureText, publicPem)
    expect(verified.ok).toBe(true)
    expect(verified.sealHashMatches).toBe(true)

    const publicKeyPath = path.join(base.root, 'public-key.pem')
    await writeFile(publicKeyPath, publicPem, 'utf8')
    const cli = path.resolve(import.meta.dirname, '..', 'src', 'cli.ts')
    const stdout = execFileSync(process.execPath, [
      cli,
      '--report',
      sealed.reportDir,
      '--seal',
      sealed.sealHash,
      '--public-key',
      publicKeyPath,
    ], {
      cwd: path.resolve(import.meta.dirname, '..'),
      encoding: 'utf8',
    })
    const envelope = JSON.parse(stdout) as {
      ok: boolean
      claimRecheck: string
      signature?: { ok: boolean }
    }
    expect(envelope.ok).toBe(true)
    expect(envelope.claimRecheck).toBe('rechecked')
    expect(envelope.signature?.ok).toBe(true)
  })

  it('fails the seal before writing when the configured signing key is missing', async () => {
    const base = await mountBase('signature-missing-key')
    bases.push(base)
    fibers.push(await mountPlugin(base, { signingKeyPath: path.join(base.root, 'missing.pem') }))
    const service = base.ctx.get('researchReport') as LocalResearchReportService
    await expect(service.assembleDetailed({
      title: 'Missing key',
      topic: 'missing-key',
      evidence: [],
      sections: [{ heading: 'Summary', paragraphs: [{ text: 'No evidence.' }] }],
      claims: [],
    })).rejects.toThrow(/cannot read signing key/u)
  })
})
