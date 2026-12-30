/**
 * The `ledger_query` model tool (Consumer): read-only queries over the
 * evidence ledger — bindings, verdicts, and the live integrity re-check.
 * @module dsh-research-report/tools/ledger-query
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
/** The evidence view schema fragment. */
const evidenceViewSchema = {
    type: 'object',
    additionalProperties: false,
    properties: {
        id: { type: 'string', required: true },
        hash: { type: 'string', required: true },
        title: { type: 'string', required: true },
        origin: { type: 'string', required: true },
        capturedAt: { type: 'string', required: true },
        bytes: { type: 'integer', required: true },
        integrity: { type: 'string', required: true, enum: ['ok', 'tampered', 'missing'] },
        journal: { type: 'string' },
        year: { type: 'string' },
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
        sessionRef: {
            type: 'object',
            additionalProperties: false,
            properties: {
                sessionId: { type: 'string', required: true },
                eventRange: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        start: { type: 'integer', required: true },
                        end: { type: 'integer', required: true },
                    },
                },
            },
        },
    },
};
/** The claim view schema fragment. */
const claimViewSchema = {
    type: 'object',
    additionalProperties: false,
    properties: {
        id: { type: 'string', required: true },
        text: { type: 'string', required: true },
        evidenceIds: { type: 'array', required: true, items: { type: 'string' } },
        dataset: { type: 'string' },
        structure: {
            oneOf: [
                {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        kind: { type: 'string', required: true, enum: ['quantity'] },
                        value: { type: 'number', required: true },
                        unit: { type: 'string' },
                        subject: { type: 'string' },
                    },
                },
                {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        kind: { type: 'string', required: true, enum: ['range'] },
                        min: { type: 'number', required: true },
                        max: { type: 'number', required: true },
                        unit: { type: 'string' },
                        subject: { type: 'string' },
                    },
                },
                {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        kind: { type: 'string', required: true, enum: ['relation'] },
                        subject: { type: 'string', required: true },
                        predicate: { type: 'string', required: true },
                        object: { type: 'string', required: true },
                    },
                },
                {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        kind: { type: 'string', required: true, enum: ['derived'] },
                        operator: { type: 'string', required: true, enum: ['sum', 'difference', 'product', 'ratio'] },
                        inputs: { type: 'array', required: true, items: { type: 'number' } },
                        value: { type: 'number', required: true },
                        unit: { type: 'string' },
                    },
                },
            ],
        },
        verdict: {
            type: 'object',
            additionalProperties: false,
            properties: {
                claimId: { type: 'string', required: true },
                status: { type: 'string', required: true, enum: ['verified', 'unverified', 'contradicted', 'insufficient', 'disproven'] },
                note: { type: 'string' },
                originUnverified: { type: 'boolean' },
                originUnverifiedEvidenceIds: { type: 'array', items: { type: 'string' } },
                at: { type: 'string', required: true },
            },
        },
    },
};
/** The tool's output schema (all four branches). */
const OUTPUT_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: {
        kind: { type: 'string', required: true, enum: ['evidence', 'claim', 'summary', 'not-found'] },
        evidence: evidenceViewSchema,
        claim: claimViewSchema,
        evidenceCount: { type: 'integer' },
        claimCount: { type: 'integer' },
        verdictCount: { type: 'integer' },
        tamperedCount: { type: 'integer' },
        evidenceIds: { type: 'array', items: { type: 'string' } },
        claimIds: { type: 'array', items: { type: 'string' } },
        message: { type: 'string' },
    },
};
/** Render the canonical value as model-facing text. */
function renderValue(value) {
    switch (value.kind) {
        case 'evidence': {
            const item = value.evidence;
            const lines = [
                `evidence ${item.id}${item.integrity === 'ok' ? '' : ` — INTEGRITY ${item.integrity.toUpperCase()}`}`,
                `  title: ${item.title}`,
                `  origin: ${item.origin}`,
                `  sha256: ${item.hash}`,
                `  captured: ${item.capturedAt} (${item.bytes} bytes)`,
                `  provenance: ${item.originVerified === true ? 'origin verified (captured by the plugin)' : 'origin UNVERIFIED (caller-supplied content; byte stability only)'}`,
                ...(item.originStatus === undefined ? [] : [`  http status: ${item.originStatus}`]),
                ...(item.originContentKind === undefined ? [] : [`  content kind: ${item.originContentKind}`]),
                ...(item.originTruncated === true ? ['  truncation: TRUNCATED by the fetch provider (claims use the stored partial bytes)'] : []),
                ...(item.requestedOrigin === undefined ? [] : [`  requested origin: ${item.requestedOrigin} (final origin above)`]),
                ...(item.sessionRefVerified === true ? [`  session anchor: VERIFIED (${item.sessionProjectionVersion ?? 'projection'})`] : []),
                ...(item.sourceFile === undefined ? [] : [`  source file: ${item.sourceFile.path} (sha256 ${item.sourceFile.sha256}, ${item.sourceFile.bytes} bytes${item.sourceFile.mediaType === undefined ? '' : `, ${item.sourceFile.mediaType}`})`]),
            ];
            if (item.integrity !== 'ok') {
                lines.push(`  WARNING: the stored bytes no longer match the indexed hash — any claim bound to this evidence verifies as contradicted`);
            }
            return [{ type: 'text', text: lines.join('\n') }];
        }
        case 'claim': {
            const claim = value.claim;
            const lines = [
                `claim ${claim.id}`,
                `  text: ${claim.text}`,
                `  evidence: ${claim.evidenceIds.join(', ') || '(none)'}`,
                ...(claim.structure === undefined ? [] : [`  structure: ${JSON.stringify(claim.structure)}`]),
            ];
            if (claim.dataset !== undefined)
                lines.push(`  dataset: ${claim.dataset}`);
            if (claim.verdict === undefined) {
                lines.push('  verdict: (never verified)');
            }
            else {
                lines.push(`  verdict: ${claim.verdict.status} at ${claim.verdict.at}${claim.verdict.note === undefined ? '' : ` — ${claim.verdict.note}`}`);
                if (claim.verdict.originUnverified === true) {
                    lines.push(`  provenance: origin UNVERIFIED for ${claim.verdict.originUnverifiedEvidenceIds?.join(', ') ?? 'bound evidence'}`);
                }
            }
            return [{ type: 'text', text: lines.join('\n') }];
        }
        case 'summary':
            return [{
                    type: 'text',
                    text: [
                        `ledger summary: ${value.evidenceCount} evidence, ${value.claimCount} claims, ${value.verdictCount} verdicts, ${value.tamperedCount} integrity failures`,
                        `evidence ids: ${value.evidenceIds.join(', ') || '(none)'}`,
                        `claim ids: ${value.claimIds.join(', ') || '(none)'}`,
                    ].join('\n'),
                }];
        case 'not-found':
            return [{ type: 'text', text: value.message }];
    }
}
/**
 * Build the `ledger_query` tool bound to the local provider.
 * @param service - the local research-report provider.
 * @returns the tool definition.
 */
export function makeLedgerQueryTool(service) {
    return defineTool({
        name: 'ledger_query',
        description: [
            'Read-only query over the verifiable research ledger (dsh-research-report): claim ↔ evidence bindings and verification verdicts.',
            'Pass claimId or evidenceId for one entry (evidence is re-hashed on read — integrity tampered/missing is reported explicitly), or neither for a ledger summary.',
        ].join('\n'),
        parameters: {
            claimId: { type: 'string', description: 'Query one claim: its bindings and latest verdict.' },
            evidenceId: { type: 'string', description: 'Query one evidence item: provenance, hash, live integrity.' },
        },
        output: {
            schema: OUTPUT_SCHEMA,
            render: (_args, value) => renderValue(value),
        },
        isConcurrencySafe: () => true,
        async execute(args, exec) {
            exec.signal.throwIfAborted();
            const session = exec.agent?.session;
            if (args.claimId !== undefined) {
                const claim = await service.getClaim(args.claimId, session);
                return claim === undefined
                    ? { kind: 'not-found', message: `no claim "${args.claimId}" in the ledger` }
                    : { kind: 'claim', claim };
            }
            if (args.evidenceId !== undefined) {
                const evidence = await service.getEvidence(args.evidenceId, session);
                return evidence === undefined
                    ? { kind: 'not-found', message: `no evidence "${args.evidenceId}" in the ledger` }
                    : { kind: 'evidence', evidence };
            }
            const [summary, evidence, claims] = await Promise.all([
                service.summarize(session),
                service.listEvidence(session),
                service.listClaims(session),
            ]);
            return {
                kind: 'summary',
                ...summary,
                evidenceIds: evidence.map(item => item.id),
                claimIds: claims.map(claim => claim.id),
            };
        },
    });
}
//# sourceMappingURL=ledger-query.js.map