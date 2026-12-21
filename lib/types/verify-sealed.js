/**
 * Read-only sealed-report verification: a deterministic, zero-network,
 * zero-model fallback that recomputes the seal and audit hashes and re-runs the
 * byte-level + integrity claim check. The optional verifier job (spawned over
 * `ctx.jobs`) repeats this same deterministic check; it is not a model review.
 * @module dsh-research-report/verify-sealed
 */
import path from 'node:path';
import { sha256Of } from "./ledger.js";
import { isSafeReportPath } from "./report-files.js";
import { verifyClaimText } from "./verify.js";
import { VERSION } from "./version.js";
/** Post-seal files the verifier allows beside the sealed file list. */
const UNSEALED_REPORT_FILES = new Set([
    'manifest.json',
    'verifier-note.md',
    'advisory-review.json',
    'signature.json',
]);
/**
 * Whether a manifest carries at least one bundled evidence file.
 * @param manifest - parsed report manifest.
 * @returns true when the report is self-contained for evidence.
 */
export function manifestHasBundledEvidence(manifest) {
    return Array.isArray(manifest.files)
        && manifest.files.some(entry => typeof entry?.path === 'string' && entry.path.startsWith('evidence/'));
}
/** Read one optional journal; a missing journal is an empty string. */
async function readOptional(deps, file) {
    try {
        return await deps.readFile(file);
    }
    catch {
        return '';
    }
}
/**
 * Deterministically verify a sealed report directory: recompute the seal hash,
 * the report hash, and the audit-journal hashes, re-run the byte-level +
 * integrity check for every claim, and confirm the gap/disproof sections exist.
 * Zero network, zero model.
 * @param reportDir - the sealed report directory.
 * @param expectedSealHash - the seal hash returned at assemble time.
 * @param deps - file and evidence readers.
 * @returns the verification result.
 */
export async function verifySealedReport(reportDir, expectedSealHash, deps) {
    const manifestText = await deps.readFile(path.join(reportDir, 'manifest.json'));
    const reportText = await deps.readFile(path.join(reportDir, 'report.md'));
    const sealHash = sha256Of(manifestText);
    const manifest = JSON.parse(manifestText);
    const reportHashMatches = sha256Of(reportText) === manifest.reportSha256;
    const verificationText = await readOptional(deps, path.join(reportDir, 'verification.jsonl'));
    const disconfirmationText = await readOptional(deps, path.join(reportDir, 'disconfirmation.jsonl'));
    const verificationMatches = manifest.verification === undefined
        ? verificationText === ''
        : sha256Of(verificationText) === manifest.verification.sha256;
    const disconfirmationMatches = manifest.disconfirmation === undefined
        ? disconfirmationText === ''
        : sha256Of(disconfirmationText) === manifest.disconfirmation.sha256;
    const journalHashesMatch = verificationMatches && disconfirmationMatches;
    const manifestFiles = Array.isArray(manifest.files) ? manifest.files : undefined;
    let filesChecked = 0;
    let filesMatched = 0;
    const fileProblems = [];
    const unexpectedFiles = [];
    const listedPaths = new Set();
    if (manifestFiles !== undefined) {
        for (const entry of manifestFiles) {
            if (typeof entry !== 'object' || entry === null
                || typeof entry.path !== 'string' || typeof entry.sha256 !== 'string'
                || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0
                || !/^[0-9a-f]{64}$/u.test(entry.sha256)
                || !isSafeReportPath(entry.path)) {
                fileProblems.push(`manifest.files has a malformed or unsafe entry: ${JSON.stringify(entry)}`);
                continue;
            }
            if (listedPaths.has(entry.path)) {
                fileProblems.push(`manifest.files repeats path: ${entry.path}`);
                continue;
            }
            listedPaths.add(entry.path);
            filesChecked += 1;
            let content;
            try {
                content = await deps.readFile(path.join(reportDir, entry.path));
            }
            catch {
                fileProblems.push(`listed sealed file is missing or unreadable: ${entry.path}`);
                continue;
            }
            if (sha256Of(content) !== entry.sha256) {
                fileProblems.push(`listed sealed file hash mismatch: ${entry.path}`);
            }
            else if (Buffer.byteLength(content, 'utf8') !== entry.bytes) {
                fileProblems.push(`listed sealed file byte length mismatch: ${entry.path}`);
            }
            else {
                filesMatched += 1;
            }
        }
        for (const required of ['report.md', 'verification.jsonl', 'disconfirmation.jsonl']) {
            if (!listedPaths.has(required))
                fileProblems.push(`manifest.files is missing required sealed file: ${required}`);
        }
        if (deps.listFiles !== undefined) {
            try {
                const actualFiles = await deps.listFiles(reportDir);
                const allowed = new Set([...listedPaths, ...UNSEALED_REPORT_FILES]);
                for (const file of actualFiles) {
                    if (!allowed.has(file))
                        unexpectedFiles.push(file);
                }
            }
            catch (error) {
                fileProblems.push(`cannot list report directory: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
    }
    const filesHashMatches = fileProblems.length === 0 && unexpectedFiles.length === 0;
    // A tampered/corrupt manifest may not carry the claim/verdict arrays; the
    // seal-hash recompute is the primary signal, so degrade to an empty re-check
    // rather than crashing.
    const claims = Array.isArray(manifest.claims) ? manifest.claims : [];
    const verdicts = Array.isArray(manifest.verdicts) ? manifest.verdicts : [];
    const manifestEvidence = Array.isArray(manifest.evidence) ? manifest.evidence : [];
    const originVerifiedEvidenceIds = manifestEvidence
        .filter(entry => entry.originVerified === true && typeof entry.id === 'string')
        .map(entry => entry.id);
    const originUnverifiedEvidenceIds = manifestEvidence
        .filter(entry => entry.originVerified !== true && typeof entry.id === 'string')
        .map(entry => entry.id);
    const originUnverifiedSet = new Set(originUnverifiedEvidenceIds);
    const evidenceById = new Map();
    for (const entry of manifestEvidence) {
        if (typeof entry === 'object' && entry !== null && typeof entry.id === 'string')
            evidenceById.set(entry.id, entry);
    }
    let sourceFilesChecked = 0;
    let sourceFilesMatched = 0;
    const sourceProblems = [];
    if (deps.readSourceBlob !== undefined) {
        for (const entry of manifestEvidence) {
            if (typeof entry !== 'object' || entry === null || entry.sourceFile === undefined)
                continue;
            const meta = entry.sourceFile;
            if (typeof meta !== 'object' || meta === null
                || typeof meta.sha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(meta.sha256)
                || !Number.isSafeInteger(meta.bytes) || meta.bytes < 0) {
                sourceProblems.push(`evidence ${String(entry.id)} has malformed sourceFile metadata`);
                continue;
            }
            let read;
            try {
                read = await deps.readSourceBlob(meta.sha256);
            }
            catch (error) {
                sourceProblems.push(`source blob ${meta.sha256} could not be read: ${error instanceof Error ? error.message : String(error)}`);
                continue;
            }
            sourceFilesChecked += 1;
            if (read === undefined || read.integrity !== 'ok') {
                sourceProblems.push(`source blob ${meta.sha256} is ${read?.integrity ?? 'missing'}`);
                continue;
            }
            if (read.bytes !== meta.bytes) {
                sourceProblems.push(`source blob ${meta.sha256} is ${read.bytes} bytes, manifest says ${meta.bytes}`);
                continue;
            }
            sourceFilesMatched += 1;
        }
    }
    const sourceFilesMatch = sourceProblems.length === 0;
    const listedEvidenceHashes = new Set();
    if (manifestFiles !== undefined) {
        for (const entry of manifestFiles) {
            if (typeof entry === 'object' && entry !== null
                && typeof entry.path === 'string'
                && isSafeReportPath(entry.path)
                && entry.path.startsWith('evidence/')) {
                const hash = entry.path.slice('evidence/'.length);
                if (/^[0-9a-f]{64}$/u.test(hash))
                    listedEvidenceHashes.add(hash);
            }
        }
    }
    const bundledEvidence = new Map();
    for (const hash of listedEvidenceHashes) {
        try {
            const content = await deps.readFile(path.join(reportDir, 'evidence', hash));
            bundledEvidence.set(hash, { content, integrity: sha256Of(content) === hash ? 'ok' : 'tampered' });
        }
        catch {
            bundledEvidence.set(hash, { content: '', integrity: 'missing' });
        }
    }
    const claimChecks = [];
    for (const claim of claims) {
        const recorded = verdicts.find(verdict => verdict.claimId === claim.id)?.status ?? 'unverified';
        const contents = [];
        let integrityFailed = false;
        const evidenceIds = Array.isArray(claim.evidenceIds) ? claim.evidenceIds : [];
        for (const evidenceId of evidenceIds) {
            const record = evidenceById.get(evidenceId);
            let read;
            if (record !== undefined && typeof record.sha256 === 'string' && bundledEvidence.has(record.sha256)) {
                read = bundledEvidence.get(record.sha256);
            }
            if (read === undefined)
                read = await deps.readEvidenceContent(evidenceId);
            if (read === undefined || read.integrity !== 'ok') {
                integrityFailed = true;
                break;
            }
            contents.push(read.content);
        }
        const recomputed = integrityFailed ? 'contradicted' : verifyClaimText(claim.text, contents).status;
        const originUnverified = evidenceIds.some(evidenceId => originUnverifiedSet.has(evidenceId));
        claimChecks.push({
            claimId: claim.id,
            recorded,
            recomputed,
            match: recorded === recomputed,
            ...(originUnverified ? { originUnverified: true } : {}),
        });
    }
    const gapSectionPresent = reportText.includes('## Appendix A: Claim verification');
    const disproofSectionPresent = reportText.includes('## Appendix D: Disconfirmation log');
    const sealHashMatches = sealHash === expectedSealHash;
    const ok = sealHashMatches
        && reportHashMatches
        && journalHashesMatch
        && filesHashMatches
        && sourceFilesMatch
        && gapSectionPresent
        && disproofSectionPresent
        && claimChecks.every(check => check.match);
    return {
        sealHash,
        sealHashMatches,
        reportHashMatches,
        journalHashesMatch,
        claimChecks,
        originVerifiedEvidenceIds,
        originUnverifiedEvidenceIds,
        filesChecked,
        filesMatched,
        fileProblems,
        unexpectedFiles,
        filesHashMatches,
        sourceFilesChecked,
        sourceFilesMatched,
        sourceProblems,
        sourceFilesMatch,
        gapSectionPresent,
        disproofSectionPresent,
        ok,
    };
}
/**
 * Render the machine-check section of `verifier-note.md` (deterministic).
 * @param result - the sealed-report verification result.
 * @returns the machine-check markdown (no trailing newline).
 */
export function renderMachineCheckMarkdown(result) {
    const originProvenance = result.originUnverifiedEvidenceIds.length === 0
        ? `${result.originVerifiedEvidenceIds.length} origin-verified / 0 caller-supplied`
        : `${result.originVerifiedEvidenceIds.length} origin-verified / ${result.originUnverifiedEvidenceIds.length} caller-supplied (origin UNVERIFIED: ${result.originUnverifiedEvidenceIds.join(', ')})`;
    const lines = [
        `- Seal hash (sha256 of manifest.json): \`${result.sealHash}\` → ${result.sealHashMatches ? 'MATCH' : 'MISMATCH'}`,
        `- Report hash (sha256 of report.md): → ${result.reportHashMatches ? 'MATCH' : 'MISMATCH'}`,
        `- Audit journal hashes (verification.jsonl + disconfirmation.jsonl): → ${result.journalHashesMatch ? 'MATCH' : 'MISMATCH'}`,
        `- Sealed file list: ${result.filesChecked === 0 ? 'legacy (no manifest.files)' : `${result.filesMatched}/${result.filesChecked} listed file(s) match`}`,
        ...(result.unexpectedFiles.length === 0 ? [] : [`- Unexpected files: ${result.unexpectedFiles.join(', ')}`]),
        ...(result.sourceFilesChecked === 0 ? [] : [`- Preserved source blobs: ${result.sourceFilesMatched}/${result.sourceFilesChecked} match`]),
        ...(result.sourceProblems.length === 0 ? [] : [`- Source blob problems: ${result.sourceProblems.join('; ')}`]),
        `- Evidence origin provenance: ${originProvenance}`,
        `- Claims re-checked: ${result.claimChecks.filter(check => check.match).length}/${result.claimChecks.length} status match`,
        `- Gap section (Appendix A): ${result.gapSectionPresent ? 'present' : 'MISSING'}`,
        `- Disproof section (Appendix D): ${result.disproofSectionPresent ? 'present' : 'MISSING'}`,
        `- Overall: ${result.ok ? 'OK' : 'FAILED'}${result.originUnverifiedEvidenceIds.length === 0 ? '' : ' — with unverified evidence origin(s)'}`,
    ];
    const mismatches = result.claimChecks.filter(check => !check.match);
    if (mismatches.length > 0) {
        lines.push('', 'Claim re-check mismatches:');
        for (const check of mismatches) {
            lines.push(`- ${check.claimId}: recorded ${check.recorded}, recomputed ${check.recomputed}`);
        }
    }
    if (result.fileProblems.length > 0) {
        lines.push('', 'Sealed file problems:');
        for (const problem of result.fileProblems)
            lines.push(`- ${problem}`);
    }
    const unverifiedOriginClaims = result.claimChecks.filter(check => check.originUnverified === true);
    if (unverifiedOriginClaims.length > 0) {
        lines.push('', 'Claims bound to caller-supplied (origin-unverified) evidence:');
        for (const check of unverifiedOriginClaims)
            lines.push(`- ${check.claimId}`);
    }
    return lines.join('\n');
}
// ── Standalone output formats (SARIF 2.1.0 + JSON) ──────────────────────────
/** The SARIF 2.1.0 schema URI. */
export const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
/** The tool name recorded in both output formats. */
export const VERIFIER_TOOL = 'dsh-research-report-verify';
/**
 * Build the standalone verification report envelope from a core result.
 * `ok` is the conjunction of every check that actually ran: the seal
 * comparison only contributes when an expected seal was supplied.
 * @param result - the core sealed-report verification result.
 * @param reportDir - the verified report directory.
 * @param expectedSealHash - the supplied seal hash, or null when none.
  * @param claimRecheck - whether claim re-checks ran.
 * @param signature - optional external-signature check.
 * @param advisory - optional advisory-file summary (non-authoritative).
  * @returns the envelope.
 */
export function buildVerificationReport(result, reportDir, expectedSealHash, claimRecheck = 'rechecked', signature, advisory) {
    const sealHashMatches = expectedSealHash === null ? null : result.sealHashMatches;
    const claimsOk = claimRecheck === 'skipped-no-ledger' || result.claimChecks.every(check => check.match);
    const ok = (sealHashMatches === null || sealHashMatches)
        && result.reportHashMatches
        && result.journalHashesMatch
        && result.filesHashMatches
        && result.sourceFilesMatch
        && result.gapSectionPresent
        && result.disproofSectionPresent
        && claimsOk
        && (signature === undefined || signature.ok);
    return {
        tool: VERIFIER_TOOL,
        schema: 'dsh-research-report/verification@v1',
        version: VERSION,
        reportDir,
        expectedSealHash,
        sealHashMatches,
        sealHash: result.sealHash,
        reportHashMatches: result.reportHashMatches,
        journalHashesMatch: result.journalHashesMatch,
        filesChecked: result.filesChecked,
        filesMatched: result.filesMatched,
        fileProblems: result.fileProblems,
        unexpectedFiles: result.unexpectedFiles,
        filesHashMatches: result.filesHashMatches,
        sourceFilesChecked: result.sourceFilesChecked,
        sourceFilesMatched: result.sourceFilesMatched,
        sourceProblems: result.sourceProblems,
        sourceFilesMatch: result.sourceFilesMatch,
        gapSectionPresent: result.gapSectionPresent,
        disproofSectionPresent: result.disproofSectionPresent,
        claimsChecked: claimRecheck === 'rechecked' ? result.claimChecks.length : 0,
        claimsMatched: claimRecheck === 'rechecked' ? result.claimChecks.filter(check => check.match).length : 0,
        claimChecks: claimRecheck === 'rechecked' ? result.claimChecks : [],
        originVerifiedEvidenceIds: result.originVerifiedEvidenceIds,
        originUnverifiedEvidenceIds: result.originUnverifiedEvidenceIds,
        claimsWithUnverifiedOrigin: claimRecheck === 'rechecked'
            ? result.claimChecks.filter(check => check.originUnverified === true).length
            : 0,
        claimRecheck,
        ...(signature === undefined ? {} : { signature }),
        ...(advisory === undefined ? {} : { advisory }),
        ok,
    };
}
/** Serialize one verification report as pretty-printed JSON. */
export function renderVerificationJson(report) {
    return `${JSON.stringify(report, null, 2)}\n`;
}
/** SARIF rule metadata keyed by rule id. */
const SARIF_RULES = [
    { id: 'seal-hash-mismatch', shortDescription: 'Recomputed seal hash does not match the expected seal' },
    { id: 'seal-hash-not-compared', shortDescription: 'No expected seal hash was supplied to compare against' },
    { id: 'report-hash-mismatch', shortDescription: 'report.md hash does not match manifest.reportSha256' },
    { id: 'journal-hash-mismatch', shortDescription: 'Audit journal hashes do not match the manifest registrations' },
    { id: 'sealed-file-mismatch', shortDescription: 'A manifest-listed sealed file is missing, malformed, or does not match its hash/byte length' },
    { id: 'unexpected-report-file', shortDescription: 'The report directory contains a file outside the sealed file list' },
    { id: 'external-signature-invalid', shortDescription: 'An external Ed25519 signature is missing or does not verify against the manifest and supplied public key' },
    { id: 'source-blob-mismatch', shortDescription: 'A preserved original source blob is missing, tampered, or does not match its manifest byte length' },
    { id: 'missing-gap-section', shortDescription: 'Appendix A (claim verification) is missing' },
    { id: 'missing-disproof-section', shortDescription: 'Appendix D (disconfirmation log) is missing' },
    { id: 'claim-verdict-mismatch', shortDescription: 'A claim re-check produced a different verdict than recorded' },
    { id: 'evidence-origin-unverified', shortDescription: 'An evidence snapshot was supplied by the caller, so its origin string is asserted rather than verified' },
    { id: 'claim-recheck-skipped', shortDescription: 'Claim re-checks were skipped because no evidence root was supplied' },
];
/**
 * Render one verification report as a SARIF 2.1.0 document. Every failed check
 * becomes a result (`error` for hash/section failures, `warning` for per-claim
 * verdict mismatches); a missing expected seal becomes a `note`.
 * @param report - the verification report.
 * @returns the SARIF 2.1.0 JSON text.
 */
export function renderSarif(report) {
    const results = [];
    const add = (ruleId, level, text, uri) => {
        results.push({ ruleId, level, message: { text }, locations: [{ physicalLocation: { artifactLocation: { uri } } }] });
    };
    if (report.sealHashMatches === false) {
        add('seal-hash-mismatch', 'error', `seal hash ${report.sealHash} does not match the expected seal`, 'manifest.json');
    }
    else if (report.sealHashMatches === null) {
        add('seal-hash-not-compared', 'note', `seal hash ${report.sealHash} computed but no expected seal was supplied`, 'manifest.json');
    }
    if (!report.reportHashMatches)
        add('report-hash-mismatch', 'error', 'report.md hash does not match manifest.reportSha256', 'report.md');
    if (!report.journalHashesMatch)
        add('journal-hash-mismatch', 'error', 'audit journal hashes do not match the manifest registrations', 'verification.jsonl');
    for (const problem of report.fileProblems) {
        add('sealed-file-mismatch', 'error', problem, 'manifest.json');
    }
    for (const file of report.unexpectedFiles) {
        add('unexpected-report-file', 'error', `unexpected file in the report directory: ${file}`, file);
    }
    if (report.signature !== undefined && !report.signature.ok) {
        add('external-signature-invalid', 'error', report.signature.reason ?? 'external signature verification failed', report.signature.present ? 'signature.json' : 'manifest.json');
    }
    for (const problem of report.sourceProblems) {
        add('source-blob-mismatch', 'error', problem, 'manifest.json');
    }
    if (!report.gapSectionPresent)
        add('missing-gap-section', 'error', 'Appendix A (claim verification) is missing from report.md', 'report.md');
    if (!report.disproofSectionPresent)
        add('missing-disproof-section', 'error', 'Appendix D (disconfirmation log) is missing from report.md', 'report.md');
    if (report.claimRecheck === 'skipped-no-ledger') {
        add('claim-recheck-skipped', 'note', 'claim re-checks skipped: no --ledger evidence root was supplied', 'manifest.json');
    }
    for (const evidenceId of report.originUnverifiedEvidenceIds) {
        add('evidence-origin-unverified', 'note', `evidence ${evidenceId}: content was supplied by the caller; the ledger proves its bytes are unchanged, not that it came from the stated origin`, 'manifest.json');
    }
    for (const check of report.claimChecks) {
        if (!check.match)
            add('claim-verdict-mismatch', 'warning', `claim ${check.claimId}: recorded ${check.recorded}, recomputed ${check.recomputed}`, 'manifest.json');
    }
    const document = {
        $schema: SARIF_SCHEMA,
        version: '2.1.0',
        runs: [{
                tool: {
                    driver: {
                        name: VERIFIER_TOOL,
                        informationUri: 'https://github.com/PerryLink/dsh-research-report',
                        version: report.version,
                        rules: SARIF_RULES.map(rule => ({ id: rule.id, shortDescription: { text: rule.shortDescription } })),
                    },
                },
                results,
                ...(report.advisory === undefined ? {} : { properties: { advisory: report.advisory } }),
            }],
    };
    return `${JSON.stringify(document, null, 2)}\n`;
}
//# sourceMappingURL=verify-sealed.js.map