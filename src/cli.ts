/**
 * Standalone sealed-report verifier CLI. One command recomputes the seal hash
 * (SHA-256 of manifest.json), the report hash, and the audit-journal hashes,
 * re-runs the byte-level + integrity claim check against the evidence ledger,
 * and prints a SARIF 2.1.0 or JSON report. Zero network, zero model, zero
 * @deepseek-ai imports — this entry bundles to a self-contained binary.
 *
 * Usage:
 *   dsh-research-verify --report <dir> [--seal <sha256>] [--ledger <dir>] [--format json|sarif]
 *
 * @module dsh-research-report/cli
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { sha256Of, sha256OfBytes } from './ledger.ts'
import type { ReportManifest } from './assemble.ts'
import {
  buildVerificationReport,
  manifestHasBundledEvidence,
  renderSarif,
  renderVerificationJson,
  verifySealedReport,
} from './verify-sealed.ts'
import type { AdvisoryReport, SealedVerificationDeps, SignatureReport } from './verify-sealed.ts'
import { listReportFiles } from './report-files.ts'
import { verifyManifestSignature } from './signature.ts'

/** One parsed CLI argument set. */
interface CliArgs {
  reportDir: string
  seal: string | null
  ledger: string | null
  publicKey: string | null
  format: 'json' | 'sarif'
}

/** Print usage and exit non-zero. */
function usage(message?: string): never {
  if (message !== undefined) console.error(`dsh-research-verify: ${message}`)
  console.error('Usage: dsh-research-verify --report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json|sarif]')
  console.error('  --report <dir>    Sealed report directory (holds manifest.json + report.md).')
  console.error('  --seal <sha256>   Expected seal hash to compare the recomputed manifest hash against.')
  console.error('  --ledger <dir>    Evidence ledger root for claim re-checks of legacy/hash-only reports.')
  console.error('  --public-key <pem> Verify signature.json with this Ed25519 public key (required for an external signature check).')
  console.error('  --format <fmt>    Output format: json (default) or sarif.')
  process.exit(message === undefined ? 0 : 2)
}

/** Parse argv into {@link CliArgs}. */
function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = { reportDir: '', seal: null, ledger: null, publicKey: null, format: 'json' }
  for (let index = 0; index < argv.length; index++) {
    const token = argv[index]!
    switch (token) {
      case '--help':
      case '-h':
        usage()
        break
      case '--report':
        args.reportDir = argv[++index] ?? ''
        break
      case '--seal':
        args.seal = argv[++index] ?? null
        break
      case '--ledger':
        args.ledger = argv[++index] ?? null
        break
      case '--public-key':
        args.publicKey = argv[++index] ?? null
        break
      case '--format':
        args.format = argv[++index] === 'sarif' ? 'sarif' : 'json'
        break
      default:
        usage(`unknown argument ${token}`)
    }
  }
  if (args.reportDir === '') usage('--report is required')
  return args
}

/** Read one evidence snapshot from a ledger root by its manifest evidence record. */
async function readLedgerEvidence(ledgerRoot: string, record: ReportManifest['evidence'][number]): Promise<{ content: string; integrity: 'ok' | 'tampered' | 'missing' } | undefined> {
  if (!/^[0-9a-f]{64}$/u.test(record.sha256)) {
    throw new Error(
      `manifest evidence "${record.id}" has an invalid sha256 ${JSON.stringify(record.sha256)}; refusing to read outside objects/`,
    )
  }
  let content: string
  try {
    content = await readFile(path.join(ledgerRoot, 'objects', record.sha256), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { content: '', integrity: 'missing' }
    throw error
  }
  return { content, integrity: sha256Of(content) === record.sha256 ? 'ok' : 'tampered' }
}

/** Read and re-hash one original source blob from a ledger root by its content address. */
async function readLedgerSourceBlob(ledgerRoot: string, hash: string): Promise<{ bytes: number; integrity: 'ok' | 'tampered' | 'missing' } | undefined> {
  if (!/^[0-9a-f]{64}$/u.test(hash)) {
    throw new Error(
      `manifest sourceFile has an invalid sha256 ${JSON.stringify(hash)}; refusing to read outside blobs/`,
    )
  }
  let content: Buffer
  try {
    content = await readFile(path.join(ledgerRoot, 'blobs', hash))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { bytes: 0, integrity: 'missing' }
    throw error
  }
  return { bytes: content.byteLength, integrity: sha256OfBytes(content) === hash ? 'ok' : 'tampered' }
}

/** The standalone verifier entry point. */
async function main(argv: readonly string[]): Promise<void> {
  const args = parseArgs(argv)

  const manifestText = await readFile(path.join(args.reportDir, 'manifest.json'), 'utf8')
  const manifest = JSON.parse(manifestText) as ReportManifest
  const sealHash = sha256Of(manifestText)

  const evidenceById = new Map((Array.isArray(manifest.evidence) ? manifest.evidence : []).map(record => [record.id, record]))

  // Without a ledger root, claim re-checks run only when the report bundles
  // its bound evidence; legacy/hash-only reports are honestly skipped.
  const claimRecheck = args.ledger !== null || manifestHasBundledEvidence(manifest)
    ? 'rechecked' as const
    : 'skipped-no-ledger' as const

  let signature: SignatureReport | undefined
  if (args.publicKey !== null) {
    const publicKeyPem = await readFile(args.publicKey, 'utf8')
    let signatureText: string | undefined
    try {
      signatureText = await readFile(path.join(args.reportDir, 'signature.json'), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    if (signatureText === undefined) {
      signature = {
        present: false,
        checked: true,
        ok: false,
        reason: 'signature.json is missing from the report directory',
      }
    } else {
      const verification = verifyManifestSignature(manifestText, signatureText, publicKeyPem)
      signature = {
        present: true,
        checked: true,
        ok: verification.ok,
        ...(verification.reason === undefined ? {} : { reason: verification.reason }),
        ...(verification.keyFingerprint === undefined ? {} : { keyFingerprint: verification.keyFingerprint }),
        ...(verification.sealHashMatches === undefined ? {} : { sealHashMatches: verification.sealHashMatches }),
        ...(verification.signedAt === undefined ? {} : { signedAt: verification.signedAt }),
      }
    }
  }

  let advisory: AdvisoryReport | undefined
  let advisoryText: string | undefined
  try {
    advisoryText = await readFile(path.join(args.reportDir, 'advisory-review.json'), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  if (advisoryText !== undefined) {
    try {
      const parsed = JSON.parse(advisoryText) as Record<string, unknown>
      const statuses = ['completed', 'unparsed', 'failed', 'cancelled', 'skipped'] as const
      const foundStatus = statuses.find(status => status === parsed.status)
      const modelRecord = typeof parsed.model === 'object' && parsed.model !== null ? parsed.model as Record<string, unknown> : undefined
      const model = modelRecord !== undefined && typeof modelRecord.provider === 'string' && typeof modelRecord.model === 'string'
        ? { provider: modelRecord.provider, model: modelRecord.model }
        : undefined
      const errorRecord = typeof parsed.error === 'object' && parsed.error !== null ? parsed.error as Record<string, unknown> : undefined
      advisory = {
        present: true,
        status: foundStatus ?? 'invalid',
        stale: typeof parsed.sealHash !== 'string' || parsed.sealHash !== sealHash,
        ...(model === undefined ? {} : { model }),
        ...(Array.isArray(parsed.findings) ? { findings: parsed.findings.length } : {}),
        ...(errorRecord !== undefined && typeof errorRecord.message === 'string' ? { error: errorRecord.message } : {}),
      }
    } catch (error) {
      advisory = {
        present: true,
        status: 'invalid',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  const deps: SealedVerificationDeps = {
    readFile: (file: string) => readFile(file, 'utf8'),
    readEvidenceContent: async (id: string) => {
      if (args.ledger === null) return undefined
      const record = evidenceById.get(id)
      if (record === undefined) return undefined
      return readLedgerEvidence(args.ledger, record)
    },
    listFiles: listReportFiles,
    ...(args.ledger === null ? {} : { readSourceBlob: (hash: string) => readLedgerSourceBlob(args.ledger!, hash) }),
  }

  const result = await verifySealedReport(args.reportDir, args.seal ?? sealHash, deps)
  const report = buildVerificationReport(result, args.reportDir, args.seal, claimRecheck, signature, advisory)

  process.stdout.write(args.format === 'sarif' ? renderSarif(report) : renderVerificationJson(report))
  if (!report.ok) process.exitCode = 1
}

void main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(`dsh-research-verify: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
