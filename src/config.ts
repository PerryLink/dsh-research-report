/**
 * Config schema and resolution for `dsh-research-report`. Every tunable is a
 * validated {@link Config} field changeable from cordis.yml; the resolution
 * step validates bounds so misconfiguration fails loud at mount.
 * @module dsh-research-report/config
 */

import path from 'node:path'
import z from '@deepseek-ai/schemastery'

/** Raw plugin config — every field optional; {@link resolveConfig} supplies the defaults. */
export interface Config {
  /** Master switch. `false` mounts nothing (no service, no tools, no prompt section). */
  enabled?: boolean
  /**
   * Evidence-ledger directory (content-addressed objects + JSONL journals),
   * resolved against the calling session's workspace root at call time when
   * relative (the host working directory when there is no session).
   */
  ledgerRoot?: string
  /**
   * Sealed-report root; each assemble writes
   * `<reportRoot>/<slug(topic)>/<YYYYMMDD-HHmmss>/{report.md,manifest.json}`.
   * Resolved against the calling session's workspace root at call time when
   * relative.
   */
  reportRoot?: string
  /**
   * Workspace root used to resolve and display workspace-path evidence.
   * Absolute, or resolved against the harness working directory when relative.
   * When omitted, the session's host working directory is used, then the
   * harness working directory.
   */
  workspaceRoot?: string
  /** Hard cap on one evidence snapshot's UTF-8 byte size. */
  maxEvidenceBytes?: number
  /** Hard cap on how many evidence items one report may bind. */
  maxEvidencePerReport?: number
  /** Deadline (ms) for one `ctx.web` fetch during evidence capture. */
  fetchTimeoutMs?: number
  /**
   * When true, DOI-typed evidence (academic source) must carry a journal name
   * and publication year at registration, otherwise it fails loud. Defaults
   * to false so non-academic evidence is never gated by journal metadata.
   */
  requireJournalMetadata?: boolean
  /**
   * Whether a sealed report bundles the content of its bound evidence under
   * `evidence/<sha256>`. `bound` (default) makes the report directory
   * self-contained; `none` keeps only ledger references and hashes.
   */
  includeEvidence?: 'bound' | 'none'
  /** Hard cap on the total bytes of a report's sealed files (including bundled evidence). */
  maxBundleBytes?: number
  /** Hard cap on one preserved original source file's byte size. */
  maxSourceFileBytes?: number
  /**
   * Optional path to a PEM-encoded Ed25519 private key. When set, sealing writes
   * a detached `signature.json` beside the manifest. The private key is read
   * only to sign and is never copied into the report; the environment variable
   * `DSH_RESEARCH_REPORT_SIGNING_KEY_PATH` is used when this field is omitted.
   */
  signingKeyPath?: string
  /**
   * Optional non-authoritative model review after sealing. Default off; when
   * enabled and a session model route, ctx.llm, and ctx.jobs are available, a
   * one-shot advisory job writes `advisory-review.json` beside the report.
   * Advisory findings never enter the manifest, verdicts, or the deterministic
   * verifier result.
   */
  advisoryEnabled?: boolean
  /** Deadline (ms) for one advisory model call. */
  advisoryTimeoutMs?: number
  /** Byte cap for the advisory prompt sent to the model. */
  advisoryMaxInputBytes?: number
  /** Output-token cap for one advisory model call. */
  advisoryMaxOutputTokens?: number
}

/** Fully resolved config handed to the runtime; roots are absolute paths. */
export interface ResolvedConfig {
  readonly enabled: boolean
  readonly ledgerRoot: string
  readonly reportRoot: string
  /** Raw configured ledger root (relative specs are re-anchored per session). */
  readonly ledgerRootSpec: string
  /** Raw configured report root (relative specs are re-anchored per session). */
  readonly reportRootSpec: string
  /** Explicit workspace root, or undefined to resolve per call/session. */
  readonly workspaceRoot: string | undefined
  readonly maxEvidenceBytes: number
  readonly maxEvidencePerReport: number
  readonly fetchTimeoutMs: number
  readonly requireJournalMetadata: boolean
  readonly includeEvidence: 'bound' | 'none'
  readonly maxBundleBytes: number
  readonly maxSourceFileBytes: number
  /** Absolute signing-key path, or undefined when external signing is off. */
  readonly signingKeyPath: string | undefined
  readonly advisoryEnabled: boolean
  readonly advisoryTimeoutMs: number
  readonly advisoryMaxInputBytes: number
  readonly advisoryMaxOutputTokens: number
}

/** Schemastery schema: the loader validates and fills defaults before `apply`. */
export const Config: z<Config> = z.object({
  enabled: z.boolean().default(true),
  ledgerRoot: z.string().default('.research-ledger'),
  reportRoot: z.string().default('research-reports'),
  workspaceRoot: z.string(),
  maxEvidenceBytes: z.number().default(2 * 1024 * 1024),
  maxEvidencePerReport: z.number().default(200),
  fetchTimeoutMs: z.number().default(20_000),
  requireJournalMetadata: z.boolean().default(false),
  includeEvidence: z.union(['bound', 'none']).default('bound'),
  maxBundleBytes: z.number().default(64 * 1024 * 1024),
  maxSourceFileBytes: z.number().default(16 * 1024 * 1024),
  signingKeyPath: z.string(),
  advisoryEnabled: z.boolean().default(false),
  advisoryTimeoutMs: z.number().default(60_000),
  advisoryMaxInputBytes: z.number().default(65_536),
  advisoryMaxOutputTokens: z.number().default(512),
})

/** Throw unless `value` is a positive safe integer. */
function assertPositiveInt(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TypeError(`${name} must be a positive safe integer, got ${String(value)}`)
  }
}

/**
 * Resolve one configured root to an absolute path. Relative roots anchor at
 * the harness working directory (the workspace the deployment runs in), which
 * keeps the ledger and the sealed reports inside the workspace by default.
 * @param value - the configured root.
 * @param name - the config key, for error messages.
 * @returns the absolute root path.
 */
function resolveRoot(value: string, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${name} must be a non-empty path`)
  }
  return path.resolve(value)
}

/**
 * Validate raw values and fill explicit defaults. Invalid bounds throw here —
 * misconfiguration fails loud at mount even without the Schemastery loader.
 * @param config - raw (possibly partial) plugin config.
 * @returns the fully resolved config.
 */
export function resolveConfig(config: Config = {}): ResolvedConfig {
  const maxEvidenceBytes = config.maxEvidenceBytes ?? 2 * 1024 * 1024
  assertPositiveInt('maxEvidenceBytes', maxEvidenceBytes)
  const maxEvidencePerReport = config.maxEvidencePerReport ?? 200
  assertPositiveInt('maxEvidencePerReport', maxEvidencePerReport)
  const fetchTimeoutMs = config.fetchTimeoutMs ?? 20_000
  assertPositiveInt('fetchTimeoutMs', fetchTimeoutMs)
  const includeEvidence = config.includeEvidence ?? 'bound'
  if (includeEvidence !== 'bound' && includeEvidence !== 'none') {
    throw new TypeError(`includeEvidence must be "bound" or "none", got ${JSON.stringify(includeEvidence)}`)
  }
  const maxBundleBytes = config.maxBundleBytes ?? 64 * 1024 * 1024
  assertPositiveInt('maxBundleBytes', maxBundleBytes)
  const maxSourceFileBytes = config.maxSourceFileBytes ?? 16 * 1024 * 1024
  assertPositiveInt('maxSourceFileBytes', maxSourceFileBytes)
  const signingKeyRaw = config.signingKeyPath ?? process.env.DSH_RESEARCH_REPORT_SIGNING_KEY_PATH
  const signingKeyPath = signingKeyRaw === undefined || signingKeyRaw.trim() === ''
    ? undefined
    : path.resolve(signingKeyRaw)
  const advisoryEnabled = config.advisoryEnabled ?? false
  const advisoryTimeoutMs = config.advisoryTimeoutMs ?? 60_000
  assertPositiveInt('advisoryTimeoutMs', advisoryTimeoutMs)
  const advisoryMaxInputBytes = config.advisoryMaxInputBytes ?? 65_536
  assertPositiveInt('advisoryMaxInputBytes', advisoryMaxInputBytes)
  const advisoryMaxOutputTokens = config.advisoryMaxOutputTokens ?? 512
  assertPositiveInt('advisoryMaxOutputTokens', advisoryMaxOutputTokens)
  const ledgerRootSpec = config.ledgerRoot ?? '.research-ledger'
  const reportRootSpec = config.reportRoot ?? 'research-reports'
  return {
    enabled: config.enabled ?? true,
    ledgerRoot: resolveRoot(ledgerRootSpec, 'ledgerRoot'),
    reportRoot: resolveRoot(reportRootSpec, 'reportRoot'),
    ledgerRootSpec,
    reportRootSpec,
    workspaceRoot: config.workspaceRoot === undefined ? undefined : resolveRoot(config.workspaceRoot, 'workspaceRoot'),
    maxEvidenceBytes,
    maxEvidencePerReport,
    fetchTimeoutMs,
    requireJournalMetadata: config.requireJournalMetadata ?? false,
    includeEvidence,
    maxBundleBytes,
    maxSourceFileBytes,
    signingKeyPath,
    advisoryEnabled,
    advisoryTimeoutMs,
    advisoryMaxInputBytes,
    advisoryMaxOutputTokens,
  }
}
