/**
 * Report assembly and sealing — pure functions. The provider owns the ledger
 * and the filesystem; this module owns request validation, the `report.md`
 * rendering, the `manifest.json` construction, and the seal hash.
 *
 * Sealing: `report.md` is rendered deterministically from the validated
 * request plus the verdicts; `manifest.json` carries the report hash, every
 * evidence hash, and the verdicts; the seal hash is the SHA-256 of the exact
 * manifest bytes. Recomputing the hashes from the sealed directory always
 * reproduces the seal.
 *
 * @module dsh-research-report/assemble
 */
import { sha256Of } from "./ledger.js";
import { validateClaimStructure } from "./structured-claims.js";
/** The manifest schema tag written into every manifest.json. */
export const MANIFEST_SCHEMA = 'dsh-research-report/v1';
/** Body marker appended after a paragraph per UNVERIFIED claim it cites. */
export const UNVERIFIED_MARK = '[未核实]';
/** Body marker appended after a paragraph per CONTRADICTED claim it cites. */
export const CONTRADICTED_MARK = '[与证据矛盾]';
/** Body marker appended after a paragraph per INSUFFICIENT claim it cites. */
export const INSUFFICIENT_MARK = '[证据不足]';
/** Body marker appended after a paragraph per DISPROVEN claim it cites. */
export const DISPROVEN_MARK = '[已证伪]';
/** A loud assemble-time request validation failure. */
export class RequestValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'RequestValidationError';
    }
}
/**
 * Slug one topic for the report directory name: unicode letters and digits
 * are kept, everything else folds to `-`; empty slugs fall back to `report`.
 * @param topic - the report topic.
 * @returns a filesystem-safe slug of at most 48 characters.
 */
export function slugify(topic) {
    const slug = topic
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/gu, '')
        .slice(0, 48);
    return slug === '' ? 'report' : slug;
}
/**
 * Format one timestamp as the version directory id `YYYYMMDD-HHmmss` (UTC).
 * @param at - the time to format.
 * @returns the directory id.
 */
export function versionIdOf(at) {
    const pad = (value) => String(value).padStart(2, '0');
    return [
        `${at.getUTCFullYear()}${pad(at.getUTCMonth() + 1)}${pad(at.getUTCDate())}`,
        `${pad(at.getUTCHours())}${pad(at.getUTCMinutes())}${pad(at.getUTCSeconds())}`,
    ].join('-');
}
/**
 * The config fingerprint recorded in every report: a short hash of the
 * resolved runtime knobs, so two reports sealed under different policies are
 * distinguishable at a glance.
 * @param knobs - the policy values that shape assembly output.
 * @returns 16 hex characters of the knobs' SHA-256.
 */
export function configFingerprint(knobs) {
    const stable = JSON.stringify({
        maxEvidenceBytes: knobs.maxEvidenceBytes,
        maxEvidencePerReport: knobs.maxEvidencePerReport,
    });
    return sha256Of(stable).slice(0, 16);
}
/**
 * Validate one assemble request; every violation throws (a loud rejection —
 * the caller must fix the request, nothing is silently skipped).
 * @param request - the frozen assemble request.
 * @param limits - the resolved caps.
 */
export function validateAssembleRequest(request, limits) {
    if (request.title.trim() === '')
        throw new RequestValidationError('title must be non-empty');
    if (request.topic.trim() === '')
        throw new RequestValidationError('topic must be non-empty');
    if (request.sections.length === 0)
        throw new RequestValidationError('sections must contain at least one section');
    for (const [index, section] of request.sections.entries()) {
        if (section.heading.trim() === '')
            throw new RequestValidationError(`sections[${index}].heading must be non-empty`);
    }
    if (request.evidence.length > limits.maxEvidencePerReport) {
        throw new RequestValidationError(`evidence has ${request.evidence.length} items, above the configured maxEvidencePerReport ${limits.maxEvidencePerReport}`);
    }
    const evidenceIds = new Set();
    for (const item of request.evidence) {
        if (item.id.trim() === '')
            throw new RequestValidationError('evidence id must be non-empty');
        if (evidenceIds.has(item.id))
            throw new RequestValidationError(`duplicate evidence id "${item.id}"`);
        evidenceIds.add(item.id);
        const bytes = Buffer.byteLength(item.content, 'utf8');
        if (bytes > limits.maxEvidenceBytes) {
            throw new RequestValidationError(`evidence "${item.id}" is ${bytes} bytes, above the configured maxEvidenceBytes ${limits.maxEvidenceBytes}`);
        }
        if (Number.isNaN(Date.parse(item.capturedAt))) {
            throw new RequestValidationError(`evidence "${item.id}" has an unparseable capturedAt ${JSON.stringify(item.capturedAt)}`);
        }
    }
    const claimIds = new Set();
    for (const claim of request.claims) {
        if (claim.id.trim() === '')
            throw new RequestValidationError('claim id must be non-empty');
        if (claimIds.has(claim.id))
            throw new RequestValidationError(`duplicate claim id "${claim.id}"`);
        claimIds.add(claim.id);
        for (const evidenceId of claim.evidenceIds) {
            if (!evidenceIds.has(evidenceId)) {
                throw new RequestValidationError(`claim "${claim.id}" binds unknown evidence id "${evidenceId}"`);
            }
        }
        const structure = claim.structure;
        if (structure !== undefined) {
            try {
                validateClaimStructure(structure);
            }
            catch (error) {
                throw new RequestValidationError(`claim "${claim.id}" has an invalid structure: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
    }
    for (const [sectionIndex, section] of request.sections.entries()) {
        for (const [paragraphIndex, paragraph] of section.paragraphs.entries()) {
            for (const claimId of paragraph.claimIds ?? []) {
                if (!claimIds.has(claimId)) {
                    throw new RequestValidationError(`sections[${sectionIndex}].paragraphs[${paragraphIndex}] cites unregistered claim id "${claimId}"`);
                }
            }
        }
    }
}
/** The status mark used in the appendix table. */
function statusMark(status) {
    switch (status) {
        case 'verified': return '✅ verified';
        case 'insufficient': return '🔍 insufficient';
        case 'unverified': return '⚠️ unverified';
        case 'contradicted': return '❌ contradicted';
        case 'disproven': return '🚫 disproven';
    }
}
/** The appendix verdict mark, with an explicit provenance caveat when needed. */
function verdictMark(verdict) {
    const mark = statusMark(verdict.status);
    return verdict.originUnverified === true ? `${mark} (⚠️ origin unverified)` : mark;
}
/** Escape a table cell. */
function cell(text) {
    return text.replace(/\|/gu, '\\|').replace(/\r?\n/gu, ' ');
}
/**
 * Render `report.md`. Unverified/insufficient/contradicted claims keep a
 * visible body marker after every paragraph that cites them — nothing is
 * silently passed. The summary line carries the drift count and the four
 * verdict counts; Appendix D lists every contradicted claim.
 * @param plan - the validated request plus verdicts and evidence records.
 * @returns the report markdown.
 */
export function renderReportMarkdown(plan) {
    const verdictByClaim = new Map(plan.verdicts.map(verdict => [verdict.claimId, verdict]));
    const claimById = new Map(plan.request.claims.map(claim => [claim.id, claim]));
    const counts = { verified: 0, unverified: 0, contradicted: 0, insufficient: 0, disproven: 0 };
    for (const verdict of plan.verdicts)
        counts[verdict.status] += 1;
    const originVerifiedCount = plan.evidence.filter(record => record.originVerified === true).length;
    const originUnverifiedCount = plan.evidence.length - originVerifiedCount;
    const originUnverifiedClaims = plan.verdicts.filter(verdict => verdict.originUnverified === true).length;
    const truncatedEvidenceCount = plan.evidence.filter(record => record.originTruncated === true).length;
    const lines = [
        `# ${plan.request.title}`,
        '',
        `- Topic: ${plan.request.topic}`,
        `- Generated: ${plan.generatedAt} (UTC)`,
        `- Claims: ${counts.verified} verified / ${counts.unverified} unverified / ${counts.contradicted} contradicted / ${counts.insufficient} insufficient / ${counts.disproven} disproven`,
        `- Drift: ${plan.driftCount} claim(s) drifted from a prior verified verdict`,
        `- Generator: dsh-research-report ${plan.pluginVersion}`,
    ];
    if (plan.evidence.length > 0) {
        const provenance = originUnverifiedCount === 0
            ? `${originVerifiedCount} origin-verified / 0 caller-supplied`
            : `${originVerifiedCount} origin-verified / ${originUnverifiedCount} caller-supplied (origin UNVERIFIED — the ledger proves byte stability, not the origin)`;
        lines.push(`- Evidence provenance: ${provenance}`);
    }
    if (originUnverifiedClaims > 0) {
        lines.push(`- Origin-unverified claims: ${originUnverifiedClaims} (byte-level check only; their evidence content was caller-supplied)`);
    }
    if (truncatedEvidenceCount > 0) {
        lines.push(`- Evidence truncation: ${truncatedEvidenceCount} snapshot(s) were capped by the fetch provider; claims were checked against the stored partial bytes`);
    }
    const flaggedCount = counts.unverified + counts.contradicted + counts.insufficient + counts.disproven;
    if (flaggedCount > 0) {
        lines.push(`- Marker legend: ${UNVERIFIED_MARK} unverified · ${INSUFFICIENT_MARK} insufficient · ${CONTRADICTED_MARK} contradicted · ${DISPROVEN_MARK} disproven`);
    }
    lines.push('');
    for (const section of plan.request.sections) {
        lines.push(`## ${section.heading}`, '');
        for (const paragraph of section.paragraphs) {
            const marks = [];
            for (const claimId of paragraph.claimIds ?? []) {
                const verdict = verdictByClaim.get(claimId);
                if (verdict?.status === 'unverified')
                    marks.push(UNVERIFIED_MARK);
                if (verdict?.status === 'insufficient')
                    marks.push(INSUFFICIENT_MARK);
                if (verdict?.status === 'contradicted')
                    marks.push(CONTRADICTED_MARK);
                if (verdict?.status === 'disproven')
                    marks.push(DISPROVEN_MARK);
            }
            lines.push(marks.length === 0 ? paragraph.text : `${paragraph.text} ${marks.join(' ')}`, '');
            const claimIds = paragraph.claimIds ?? [];
            if (claimIds.length > 0) {
                const refs = claimIds.map(claimId => {
                    const claim = claimById.get(claimId);
                    const verdict = verdictByClaim.get(claimId);
                    const status = verdict?.status ?? 'unregistered';
                    const evidenceIds = claim?.evidenceIds ?? [];
                    return `${claimId} (${status})${evidenceIds.length === 0 ? '' : ` → ${evidenceIds.join(', ')}`}`;
                });
                lines.push(`_Claims: ${refs.join('; ')}_`, '');
            }
        }
    }
    lines.push('## Appendix A: Claim verification', '');
    if (plan.verdicts.length === 0) {
        lines.push('No claims were registered.', '');
    }
    else {
        lines.push('| Claim | Verdict | Evidence | Note |', '|---|---|---|---|');
        for (const verdict of plan.verdicts) {
            const claim = claimById.get(verdict.claimId);
            lines.push(`| ${cell(verdict.claimId)} | ${verdictMark(verdict)} | ${cell((claim?.evidenceIds ?? []).join(', '))} | ${cell(verdict.note ?? '')} |`);
        }
        lines.push('');
        if (plan.bundledEvidence === true) {
            lines.push('_Bound evidence snapshots are bundled under `evidence/<sha256>` in this report directory._', '');
        }
    }
    lines.push('## Appendix B: Evidence list', '');
    if (plan.evidence.length === 0) {
        lines.push('No evidence was bound.', '');
    }
    else {
        lines.push('| Id | Title | Origin | SHA-256 | Captured | Session anchor | Provenance |', '|---|---|---|---|---|---|---|');
        for (const record of plan.evidence) {
            const anchor = record.sessionRef === undefined
                ? ''
                : `session ${record.sessionRef.sessionId} [${record.sessionRef.eventRange.start}-${record.sessionRef.eventRange.end}]${record.sessionRefVerified === true ? ' (verified projection)' : ''}`;
            const provenanceParts = [record.originVerified === true ? '✅ origin verified' : '⚠️ origin UNVERIFIED'];
            if (record.originStatus !== undefined)
                provenanceParts.push(`HTTP ${record.originStatus}`);
            if (record.originContentKind !== undefined)
                provenanceParts.push(record.originContentKind);
            if (record.originTruncated === true)
                provenanceParts.push('⚠️ truncated');
            if (record.requestedOrigin !== undefined)
                provenanceParts.push(`redirected from ${record.requestedOrigin}`);
            if (record.sourceFile !== undefined)
                provenanceParts.push(`source file ${record.sourceFile.path}`);
            const provenance = provenanceParts.join(' · ');
            lines.push(`| ${cell(record.id)} | ${cell(record.title)} | ${cell(record.origin)} | \`${record.hash}\` | ${record.capturedAt} | ${cell(anchor)} | ${provenance} |`);
        }
        lines.push('');
    }
    lines.push('## Appendix C: Seal', '', `- Manifest: \`manifest.json\` (schema ${MANIFEST_SCHEMA})`, `- Config fingerprint: \`${plan.fingerprint}\``, `- Generated: ${plan.generatedAt} (UTC)`, '');
    lines.push('## Appendix D: Disconfirmation log (证伪记录)', '');
    const falsified = plan.verdicts.filter(verdict => verdict.status === 'contradicted' || verdict.status === 'disproven');
    if (falsified.length === 0) {
        lines.push('No claims were contradicted or disproven.', '');
    }
    else {
        lines.push('| Claim | Verdict | Evidence | Note |', '|---|---|---|---|');
        for (const verdict of falsified) {
            const claim = claimById.get(verdict.claimId);
            lines.push(`| ${cell(verdict.claimId)} | ${verdictMark(verdict)} | ${cell((claim?.evidenceIds ?? []).join(', '))} | ${cell(verdict.note ?? '')} |`);
        }
        lines.push('');
    }
    return `${lines.join('\n').trimEnd()}\n`;
}
/**
 * Build the manifest document for one sealed report. Key order is fixed by
 * construction so the serialized bytes (and therefore the seal hash) are
 * deterministic for the same inputs.
 * @param plan - the validated request plus verdicts and evidence records.
 * @param reportSha256 - the SHA-256 of the rendered report.md bytes.
 * @returns the manifest document.
 */
export function buildManifest(plan, reportSha256, files) {
    return {
        schema: MANIFEST_SCHEMA,
        title: plan.request.title,
        topic: plan.request.topic,
        generatedAt: plan.generatedAt,
        generator: `dsh-research-report ${plan.pluginVersion}`,
        reportFile: 'report.md',
        reportSha256,
        configFingerprint: plan.fingerprint,
        evidence: plan.evidence.map(record => ({
            id: record.id,
            sha256: record.hash,
            origin: record.origin,
            title: record.title,
            capturedAt: record.capturedAt,
            bytes: record.bytes,
            ...(record.sessionRef === undefined ? {} : { sessionRef: record.sessionRef }),
            ...(record.originVerified === true ? { originVerified: true } : {}),
            ...(record.originUnverified === true ? { originUnverified: true } : {}),
            ...(record.requestedOrigin === undefined ? {} : { requestedOrigin: record.requestedOrigin }),
            ...(record.originStatus === undefined ? {} : { originStatus: record.originStatus }),
            ...(record.originTruncated === true ? { originTruncated: true } : {}),
            ...(record.originContentKind === undefined ? {} : { originContentKind: record.originContentKind }),
            ...(record.sessionRefVerified === true ? { sessionRefVerified: true } : {}),
            ...(record.sessionProjectionVersion === undefined ? {} : { sessionProjectionVersion: record.sessionProjectionVersion }),
            ...(record.sourceFile === undefined ? {} : { sourceFile: record.sourceFile }),
        })),
        ...(files === undefined ? {} : { files }),
        claims: plan.request.claims.map(claim => {
            const structure = claim.structure;
            return {
                id: claim.id,
                text: claim.text,
                evidenceIds: claim.evidenceIds,
                ...(structure === undefined ? {} : { structure }),
            };
        }),
        verdicts: plan.verdicts,
        driftCount: plan.driftCount,
        ...(plan.verification === undefined ? {} : { verification: plan.verification }),
        ...(plan.disconfirmation === undefined ? {} : { disconfirmation: plan.disconfirmation }),
    };
}
/**
 * Serialize one manifest to its exact durable bytes. The seal hash is the
 * SHA-256 of this text.
 * @param manifest - the manifest document.
 * @returns the canonical manifest.json content.
 */
export function serializeManifest(manifest) {
    return `${JSON.stringify(manifest, null, 2)}\n`;
}
/**
 * Serialize the pre-delivery re-audit journal (`verification.jsonl`). Field
 * order is fixed by construction, so the bytes (and the manifest seal that
 * covers them) are deterministic for the same inputs.
 * @param entries - the re-audit records in claim order.
 * @returns the canonical JSONL content.
 */
export function serializeVerificationJournal(entries) {
    return entries.map(entry => `${JSON.stringify(entry)}\n`).join('');
}
/**
 * Serialize the falsification journal (`disconfirmation.jsonl`). Field order
 * is fixed by construction, so the bytes (and the manifest seal that covers
 * them) are deterministic for the same inputs.
 * @param entries - the falsified-claim records in claim order.
 * @returns the canonical JSONL content.
 */
export function serializeDisconfirmationJournal(entries) {
    return entries.map(entry => `${JSON.stringify(entry)}\n`).join('');
}
//# sourceMappingURL=assemble.js.map