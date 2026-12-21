/**
 * Read-only sealed-report verification: a deterministic, zero-network,
 * zero-model fallback that recomputes the seal and audit hashes and re-runs the
 * byte-level + integrity claim check. The optional verifier job (spawned over
 * `ctx.jobs`) repeats this same deterministic check; it is not a model review.
 * @module dsh-research-report/verify-sealed
 */
import type { ReportManifest } from './assemble.js';
import type { EvidenceIntegrity, VerdictStatus } from './service.js';
/** One claim's re-check within the sealed-report verification. */
export interface SealedVerificationClaim {
    /** The claim id. */
    claimId: string;
    /** The status recorded in the manifest. */
    recorded: VerdictStatus;
    /** The status recomputed by the byte-level + integrity re-check. */
    recomputed: VerdictStatus;
    /** True when the recomputed status matches the recorded one. */
    match: boolean;
    /** True when at least one bound evidence snapshot has an unverified origin. */
    originUnverified?: true;
}
/** The deterministic sealed-report verification result. */
export interface SealedVerificationResult {
    /** Recomputed SHA-256 of manifest.json. */
    sealHash: string;
    /** True when the recomputed seal hash equals the expected one. */
    sealHashMatches: boolean;
    /** True when the recomputed report.md hash matches manifest.reportSha256. */
    reportHashMatches: boolean;
    /** True when the audit journal hashes match the manifest registrations. */
    journalHashesMatch: boolean;
    /** Number of manifest-listed sealed files checked (0 for legacy reports). */
    filesChecked: number;
    /** Number of manifest-listed sealed files whose hash and byte length matched. */
    filesMatched: number;
    /** Problems found while checking the sealed file list. */
    fileProblems: string[];
    /** Report-directory files outside the sealed file list and allowed post-seal artifacts. */
    unexpectedFiles: string[];
    /** True when the sealed file list (when present) is complete and no unexpected files exist. */
    filesHashMatches: boolean;
    /** Number of preserved original source blobs checked (0 when no ledger reader exists). */
    sourceFilesChecked: number;
    /** Number of preserved source blobs whose hash and byte length matched. */
    sourceFilesMatched: number;
    /** Problems found while checking preserved source blobs. */
    sourceProblems: string[];
    /** True when every checked preserved source blob matched (or none could be checked). */
    sourceFilesMatch: boolean;
    /** Per-claim re-checks. */
    claimChecks: SealedVerificationClaim[];
    /** Evidence ids whose bytes were captured from their origin by this package. */
    originVerifiedEvidenceIds: string[];
    /** Evidence ids supplied by the caller (origin asserted, not verified). */
    originUnverifiedEvidenceIds: string[];
    /** True when the gap section (Appendix A) is present. */
    gapSectionPresent: boolean;
    /** True when the disproof section (Appendix D) is present. */
    disproofSectionPresent: boolean;
    /** True when every hash/section check passed AND every claim re-check matched. */
    ok: boolean;
}
/** Filesystem + ledger dependencies injected for testability. */
export interface SealedVerificationDeps {
    /** Read one file by absolute path. */
    readFile(file: string): Promise<string>;
    /** Read one evidence snapshot's bytes + integrity, or undefined when unknown. */
    readEvidenceContent(id: string): Promise<{
        content: string;
        integrity: EvidenceIntegrity;
    } | undefined>;
    /** List every file (relative paths) under one report directory, when available. */
    listFiles?(directory: string): Promise<string[]>;
    /** Read and re-hash one source blob by its SHA-256 content address, when available. */
    readSourceBlob?(hash: string): Promise<{
        bytes: number;
        integrity: EvidenceIntegrity;
    } | undefined>;
}
/**
 * Whether a manifest carries at least one bundled evidence file.
 * @param manifest - parsed report manifest.
 * @returns true when the report is self-contained for evidence.
 */
export declare function manifestHasBundledEvidence(manifest: ReportManifest): boolean;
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
export declare function verifySealedReport(reportDir: string, expectedSealHash: string, deps: SealedVerificationDeps): Promise<SealedVerificationResult>;
/**
 * Render the machine-check section of `verifier-note.md` (deterministic).
 * @param result - the sealed-report verification result.
 * @returns the machine-check markdown (no trailing newline).
 */
export declare function renderMachineCheckMarkdown(result: SealedVerificationResult): string;
/** The SARIF 2.1.0 schema URI. */
export declare const SARIF_SCHEMA = "https://json.schemastore.org/sarif-2.1.0.json";
/** The tool name recorded in both output formats. */
export declare const VERIFIER_TOOL = "dsh-research-report-verify";
/** The JSON report emitted by the standalone verifier. */
export interface VerificationReport {
    /** Tool name. */
    tool: typeof VERIFIER_TOOL;
    /** Discriminator of the verification report (version 1). */
    schema: 'dsh-research-report/verification@v1';
    /** Producer version. */
    version: string;
    /** The verified report directory. */
    reportDir: string;
    /** The expected seal hash, or null when none was supplied (not compared). */
    expectedSealHash: string | null;
    /** True/false when a seal was compared, null when none was supplied. */
    sealHashMatches: boolean | null;
    /** Recomputed SHA-256 of manifest.json. */
    sealHash: string;
    /** True when the recomputed report.md hash matches manifest.reportSha256. */
    reportHashMatches: boolean;
    /** True when the audit journal hashes match the manifest registrations. */
    journalHashesMatch: boolean;
    /** Number of manifest-listed sealed files checked (0 for legacy reports). */
    filesChecked: number;
    /** Number of manifest-listed sealed files whose hash and byte length matched. */
    filesMatched: number;
    /** Problems found while checking the sealed file list. */
    fileProblems: string[];
    /** Report-directory files outside the sealed file list and allowed post-seal artifacts. */
    unexpectedFiles: string[];
    /** True when the sealed file list (when present) is complete and no unexpected files exist. */
    filesHashMatches: boolean;
    /** Number of preserved source blobs checked (0 when no ledger reader was supplied). */
    sourceFilesChecked: number;
    /** Number of preserved source blobs whose hash and byte length matched. */
    sourceFilesMatched: number;
    /** Problems found while checking preserved source blobs. */
    sourceProblems: string[];
    /** True when every checked source blob matched (or none could be checked). */
    sourceFilesMatch: boolean;
    /** True when the gap section (Appendix A) is present. */
    gapSectionPresent: boolean;
    /** True when the disproof section (Appendix D) is present. */
    disproofSectionPresent: boolean;
    /** Number of claims whose status was re-checked. */
    claimsChecked: number;
    /** Number of claims whose recomputed status matched the recorded one. */
    claimsMatched: number;
    /** Per-claim re-checks. */
    claimChecks: SealedVerificationClaim[];
    /** Evidence ids whose bytes were captured from their origin by this package. */
    originVerifiedEvidenceIds: string[];
    /** Evidence ids supplied by the caller (origin asserted, not verified). */
    originUnverifiedEvidenceIds: string[];
    /** Number of checked claims bound to at least one origin-unverified evidence item. */
    claimsWithUnverifiedOrigin: number;
    /** Whether claim re-checks ran (`rechecked`) or were skipped for missing evidence (`skipped-no-ledger`). */
    claimRecheck: 'rechecked' | 'skipped-no-ledger';
    /** Optional detached-signature check; omitted when no public key was supplied. */
    signature?: SignatureReport;
    /** Non-authoritative advisory file summary; never affects `ok`. */
    advisory?: AdvisoryReport;
    /** True when every performed check passed. */
    ok: boolean;
}
/** One detached external-signature verification result. */
export interface SignatureReport {
    /** Whether signature.json was present in the report directory. */
    present: boolean;
    /** Whether a public key was supplied and the signature was checked. */
    checked: boolean;
    /** True only when the signature verified against the manifest bytes and public key. */
    ok: boolean;
    /** Stable explanation when ok is false. */
    reason?: string;
    /** Fingerprint of the supplied public key (SPKI DER SHA-256). */
    keyFingerprint?: string;
    /** Whether the signature file's sealHash matches the current manifest bytes. */
    sealHashMatches?: boolean;
    /** Signature document's signedAt value, when parsed. */
    signedAt?: string;
}
/** Summary of the advisory file, deliberately outside the deterministic `ok`. */
export interface AdvisoryReport {
    present: boolean;
    status: 'completed' | 'unparsed' | 'failed' | 'cancelled' | 'skipped' | 'invalid';
    /** True when the advisory was written against a different seal. */
    stale?: boolean;
    model?: {
        provider: string;
        model: string;
    };
    findings?: number;
    error?: string;
}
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
export declare function buildVerificationReport(result: SealedVerificationResult, reportDir: string, expectedSealHash: string | null, claimRecheck?: 'rechecked' | 'skipped-no-ledger', signature?: SignatureReport, advisory?: AdvisoryReport): VerificationReport;
/** Serialize one verification report as pretty-printed JSON. */
export declare function renderVerificationJson(report: VerificationReport): string;
/**
 * Render one verification report as a SARIF 2.1.0 document. Every failed check
 * becomes a result (`error` for hash/section failures, `warning` for per-claim
 * verdict mismatches); a missing expected seal becomes a `note`.
 * @param report - the verification report.
 * @returns the SARIF 2.1.0 JSON text.
 */
export declare function renderSarif(report: VerificationReport): string;
//# sourceMappingURL=verify-sealed.d.ts.map