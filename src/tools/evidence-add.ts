/**
 * The `evidence_add` model tool (Consumer): register one evidence snapshot in
 * the ledger. `content` given inline is used verbatim; absent, the origin is
 * captured — a URL through the `ctx.web` seam, a workspace path from disk.
 * @module dsh-research-report/tools/evidence-add
 */

import { defineTool } from '@deepseek-ai/dsh-tools'
import { CaptureError } from '../gather.ts'
import { ResearchReportError } from '../provider-local.ts'
import type { LocalResearchReportService } from '../provider-local.ts'
import type { SourceFileMetadata } from '../service.ts'

/** The canonical success value. */
interface EvidenceAddSuccess {
  ok: true
  evidenceId: string
  hash: string
  bytes: number
  title: string
  origin: string
  capturedAt: string
  deduplicated: boolean
  /** True when the plugin captured the bytes from `origin` (URL fetch / file read). */
  originVerified?: true
  /** True when `content` was supplied inline: the origin string is asserted, not verified. */
  originUnverified?: true
  /** The originally requested URL when a redirect changed the final origin. */
  requestedOrigin?: string
  /** HTTP status code of a captured web response. */
  originStatus?: number
  /** True when the fetch provider capped the captured snapshot. */
  originTruncated?: true
  /** Decoded body kind of a captured web response. */
  originContentKind?: 'html' | 'text'
  /** True when the sessionRef range was resolved through ctx.sessionQuery and checked. */
  sessionRefVerified?: true
  /** Deterministic projection version used for a verified sessionRef. */
  sessionProjectionVersion?: string
  /** Original source file preserved in the ledger's binary CAS. */
  sourceFile?: SourceFileMetadata
}

/** The canonical domain-failure value (capability absence still throws). */
interface EvidenceAddFailure {
  ok: false
  error: { code: string; message: string }
}

/** The `evidence_add` canonical value. */
export type EvidenceAddValue = EvidenceAddSuccess | EvidenceAddFailure

/** The tool's output schema (both branches). */
const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    ok: { type: 'boolean', required: true },
    evidenceId: { type: 'string' },
    hash: { type: 'string' },
    bytes: { type: 'integer' },
    title: { type: 'string' },
    origin: { type: 'string' },
    capturedAt: { type: 'string' },
    deduplicated: { type: 'boolean' },
    originVerified: { type: 'boolean' },
    originUnverified: { type: 'boolean' },
    requestedOrigin: { type: 'string' },
    originStatus: { type: 'integer' },
    originTruncated: { type: 'boolean' },
    originContentKind: { type: 'string', enum: ['html', 'text'] },
    sessionRefVerified: { type: 'boolean' },
    sessionProjectionVersion: { type: 'string' },
    sourceFile: {
      type: 'object',
      additionalProperties: false,
      properties: {
        path: { type: 'string', required: true },
        sha256: { type: 'string', required: true },
        bytes: { type: 'integer', required: true },
        mediaType: { type: 'string' },
      },
    },
    error: {
      type: 'object',
      additionalProperties: false,
      properties: {
        code: { type: 'string', required: true },
        message: { type: 'string', required: true },
      },
    },
  },
} as const

/**
 * Build the `evidence_add` tool bound to the local provider.
 * @param service - the local research-report provider.
 * @returns the tool definition.
 */
export function makeEvidenceAddTool(service: LocalResearchReportService) {
  return defineTool({
    name: 'evidence_add',
    description: [
      'Register one evidence snapshot in the verifiable research ledger (dsh-research-report).',
      '',
      'Pass `content` inline when you already hold the text; otherwise the origin is captured for you — a URL is fetched through the harness web capability (ctx.web), a workspace-relative path is read from disk. With `sessionRef`, omit `content` to capture the deterministic projection of that event range through the optional ctx.sessionQuery service; if you supply `content` with `sessionRef`, it must appear verbatim in that projection. Snapshots are content-addressed and immutable: the same content is stored once, and any later byte change is detected as tampering during verification.',
      '',
      'For binary or Office/PDF sources, pass `sourceFile` (workspace-relative) to preserve the original bytes in the ledger blob CAS while `content` carries their text projection; claims bind the text projection, and a source without a text projection fails closed.',
      '',
      'Provenance is recorded honestly: content captured from the origin is marked `originVerified`; inline content is marked `originUnverified` because the ledger proves the bytes are unchanged, not that they came from the stated origin.',
      '',
      'Returns the evidence id and its SHA-256 hash. Bind the id to claims in research_report.',
    ].join('\n'),
    parameters: {
      origin: {
        type: 'string',
        required: true,
        description: 'Where the evidence comes from: an http(s) URL, a DOI (10.xxxx/xxxx), or a workspace-relative path.',
      },
      content: {
        type: 'string',
        description: 'The verbatim snapshot text. When omitted, the origin is captured (URL fetched / file read), or the sessionRef range is projected when ctx.sessionQuery is mounted; DOI evidence requires inline content unless sessionRef captures it.',
      },
      title: {
        type: 'string',
        description: 'Display title (defaults to the origin).',
      },
      journal: {
        type: 'string',
        description: 'Journal name (optional; required for DOI evidence when requireJournalMetadata is enabled).',
      },
      year: {
        type: 'string',
        description: 'Publication year (optional; required for DOI evidence when requireJournalMetadata is enabled).',
      },
      sessionRef: {
        type: 'object',
        additionalProperties: false,
        properties: {
          sessionId: { type: 'string', required: true, description: 'The session whose log holds the source events.' },
          eventRange: {
            type: 'object',
            required: true,
            additionalProperties: false,
            properties: {
              start: { type: 'integer', required: true, description: 'Inclusive start event index.' },
              end: { type: 'integer', required: true, description: 'Inclusive end event index (>= start).' },
            },
          },
        },
        description: 'Optional session-event anchor (sessionId + eventRange). With ctx.sessionQuery mounted, omitting `content` captures the deterministic event-range projection; inline `content` must appear verbatim in that projection. Without the service, inline content is required and the anchor remains unverified (manual session-log review).',
      },
      sourceFile: {
        type: 'string',
        description: 'Optional workspace-relative original file (PDF, Office, image, CSV, …). Its exact bytes are stored in ledger/blobs and its metadata is sealed; `content` must still carry the text projection used by claims.',
      },
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render: (_args, value) => {
        const result = value as EvidenceAddValue
        if (!result.ok) {
          return [{ type: 'text', text: `evidence_add failed (${result.error.code}): ${result.error.message}` }]
        }
        return [{
          type: 'text',
          text: [
            `evidence registered: ${result.evidenceId}${result.deduplicated ? ' (already stored — deduplicated)' : ''}`,
            `sha256: ${result.hash}`,
            `origin: ${result.origin}`,
            `provenance: ${result.originVerified === true ? 'origin verified (captured by the plugin)' : 'origin UNVERIFIED (caller-supplied content; the ledger proves byte stability only)'}`,
            ...(result.originStatus === undefined ? [] : [`http status: ${result.originStatus}`]),
            ...(result.originContentKind === undefined ? [] : [`content kind: ${result.originContentKind}`]),
            ...(result.originTruncated === true ? ['capture: TRUNCATED by the fetch provider — claims are checked against the stored partial bytes'] : []),
            ...(result.requestedOrigin === undefined ? [] : [`requested origin: ${result.requestedOrigin} (final origin above)`]),
            ...(result.sessionRefVerified === true ? [`session anchor: VERIFIED against the session log (${result.sessionProjectionVersion ?? 'projection'})`] : []),
            ...(result.sourceFile === undefined ? [] : [`source file: ${result.sourceFile.path} (sha256 ${result.sourceFile.sha256}, ${result.sourceFile.bytes} bytes${result.sourceFile.mediaType === undefined ? '' : `, ${result.sourceFile.mediaType}`})`]),
            `bytes: ${result.bytes}`,
          ].join('\n'),
        }]
      },
    },
    async execute(args, exec) {
      exec.signal.throwIfAborted()
      const session = exec.agent?.session
      try {
        const added = args.content !== undefined
          ? await service.addEvidence(
            {
              title: args.title ?? args.origin,
              origin: args.origin,
              content: args.content,
              ...(args.journal === undefined ? {} : { journal: args.journal }),
              ...(args.year === undefined ? {} : { year: args.year }),
              ...(args.sessionRef === undefined ? {} : { sessionRef: args.sessionRef }),
              ...(args.sourceFile === undefined ? {} : { sourceFile: args.sourceFile }),
            },
            session,
          )
          : args.sessionRef !== undefined
            ? await service.addEvidence(
              {
                title: args.title ?? args.origin,
                origin: args.origin,
                ...(args.journal === undefined ? {} : { journal: args.journal }),
                ...(args.year === undefined ? {} : { year: args.year }),
                sessionRef: args.sessionRef,
                ...(args.sourceFile === undefined ? {} : { sourceFile: args.sourceFile }),
              },
              session,
            )
          : args.sourceFile !== undefined
            ? await service.addEvidence(
              {
                title: args.title ?? args.origin,
                origin: args.origin,
                sourceFile: args.sourceFile,
              },
              session,
            )
          : await service.captureAndRegister(args.origin, args.title, exec.signal, session)
        return {
          ok: true as const,
          evidenceId: added.record.id,
          hash: added.record.hash,
          bytes: added.record.bytes,
          title: added.record.title,
          origin: added.record.origin,
          capturedAt: added.record.capturedAt,
          deduplicated: added.deduplicated,
          ...(added.record.originVerified === true ? { originVerified: true as const } : {}),
          ...(added.record.originUnverified === true ? { originUnverified: true as const } : {}),
          ...(added.record.requestedOrigin === undefined ? {} : { requestedOrigin: added.record.requestedOrigin }),
          ...(added.record.originStatus === undefined ? {} : { originStatus: added.record.originStatus }),
          ...(added.record.originTruncated === true ? { originTruncated: true as const } : {}),
          ...(added.record.originContentKind === undefined ? {} : { originContentKind: added.record.originContentKind }),
          ...(added.record.sessionRefVerified === true ? { sessionRefVerified: true as const } : {}),
          ...(added.record.sessionProjectionVersion === undefined ? {} : { sessionProjectionVersion: added.record.sessionProjectionVersion }),
          ...(added.record.sourceFile === undefined ? {} : { sourceFile: added.record.sourceFile }),
        }
      } catch (error) {
        // The web capability being absent for a URL origin is a deployment
        // fact: fail loudly (isError) so the model stops retrying URLs.
        if (error instanceof CaptureError && error.code === 'WEB_UNAVAILABLE') throw error
        if (error instanceof CaptureError || error instanceof ResearchReportError) {
          return { ok: false as const, error: { code: error.code, message: error.message } }
        }
        throw error
      }
    },
  })
}
