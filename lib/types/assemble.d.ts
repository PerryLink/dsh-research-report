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
import type { EvidenceRecord } from './service.js';
import type { AssembleReportRequest, ClaimStructure, ClaimVerdict, SourceFileMetadata } from './service.js';
/** The manifest schema tag written into every manifest.json. */
export declare const MANIFEST_SCHEMA = "dsh-research-report/v1";
/** Body marker appended after a paragraph per UNVERIFIED claim it cites. */
export declare const UNVERIFIED_MARK = "[\u672A\u6838\u5B9E]";
/** Body marker appended after a paragraph per CONTRADICTED claim it cites. */
export declare const CONTRADICTED_MARK = "[\u4E0E\u8BC1\u636E\u77DB\u76FE]";
/** Body marker appended after a paragraph per INSUFFICIENT claim it cites. */
export declare const INSUFFICIENT_MARK = "[\u8BC1\u636E\u4E0D\u8DB3]";
/** Body marker appended after a paragraph per DISPROVEN claim it cites. */
export declare const DISPROVEN_MARK = "[\u5DF2\u8BC1\u4F2A]";
/** A loud assemble-time request validation failure. */
export declare class RequestValidationError extends Error {
    constructor(message: string);
}
/**
 * Slug one topic for the report directory name: unicode letters and digits
 * are kept, everything else folds to `-`; empty slugs fall back to `report`.
 * @param topic - the report topic.
 * @returns a filesystem-safe slug of at most 48 characters.
 */
export declare function slugify(topic: string): string;
/**
 * Format one timestamp as the version directory id `YYYYMMDD-HHmmss` (UTC).
 * @param at - the time to format.
 * @returns the directory id.
 */
export declare function versionIdOf(at: Date): string;
/**
 * The config fingerprint recorded in every report: a short hash of the
 * resolved runtime knobs, so two reports sealed under different policies are
 * distinguishable at a glance.
 * @param knobs - the policy values that shape assembly output.
 * @returns 16 hex characters of the knobs' SHA-256.
 */
export declare function configFingerprint(knobs: {
    maxEvidenceBytes: number;
    maxEvidencePerReport: number;
}): string;
/**
 * Validate one assemble request; every violation throws (a loud rejection —
 * the caller must fix the request, nothing is silently skipped).
 * @param request - the frozen assemble request.
 * @param limits - the resolved caps.
 */
export declare function validateAssembleRequest(request: AssembleReportRequest, limits: {
    maxEvidenceBytes: number;
    maxEvidencePerReport: number;
}): void;
/** Everything the renderers need: the validated request plus the outcomes. */
export interface ReportPlan {
    /** The validated request. */
    request: AssembleReportRequest;
    /** Per-claim verdicts (claim registration order). */
    verdicts: ClaimVerdict[];
    /** The durable evidence records (hash + provenance). */
    evidence: EvidenceRecord[];
    /** ISO-8601 generation time. */
    generatedAt: string;
    /** The config fingerprint. */
    fingerprint: string;
    /** The generator version. */
    pluginVersion: string;
    /** Claims whose verdict drifted from a prior verified state (re-audit). */
    driftCount: number;
    /** Registration of `verification.jsonl`, when at least one claim was re-audited. */
    verification?: {
        file: string;
        sha256: string;
        entries: number;
    };
    /** Registration of `disconfirmation.jsonl`, when at least one claim was contradicted. */
    disconfirmation?: {
        file: string;
        sha256: string;
        entries: number;
    };
    /** True when the bound evidence contents are bundled under `evidence/` by default. */
    bundledEvidence?: true;
}
/**
 * Render `report.md`. Unverified/insufficient/contradicted claims keep a
 * visible body marker after every paragraph that cites them — nothing is
 * silently passed. The summary line carries the drift count and the four
 * verdict counts; Appendix D lists every contradicted claim.
 * @param plan - the validated request plus verdicts and evidence records.
 * @returns the report markdown.
 */
export declare function renderReportMarkdown(plan: ReportPlan): string;
/** The durable manifest document (`manifest.json`). */
export interface ReportManifest {
    schema: typeof MANIFEST_SCHEMA;
    title: string;
    topic: string;
    generatedAt: string;
    generator: string;
    reportFile: string;
    reportSha256: string;
    configFingerprint: string;
    evidence: Array<{
        id: string;
        sha256: string;
        origin: string;
        title: string;
        capturedAt: string;
        bytes: number;
        sessionRef?: {
            sessionId: string;
            eventRange: {
                start: number;
                end: number;
            };
        };
        /** True when the package captured the bytes from `origin` (fetch/read). */
        originVerified?: true;
        /** True when the caller supplied `content` inline (origin asserted, not verified). */
        originUnverified?: true;
        /** The originally requested URL when a redirect changed the final `origin`. */
        requestedOrigin?: string;
        /** HTTP status code of a captured web response. */
        originStatus?: number;
        /** True when the capture provider capped the response body. */
        originTruncated?: true;
        /** Decoded body kind of a captured web response. */
        originContentKind?: 'html' | 'text';
        /** True when the sessionRef was resolved through ctx.sessionQuery and checked. */
        sessionRefVerified?: true;
        /** Deterministic projection version used for a verified sessionRef. */
        sessionProjectionVersion?: string;
        /** Original source-file metadata preserved in the ledger's binary CAS. */
        sourceFile?: SourceFileMetadata;
    }>;
    claims: Array<{
        id: string;
        text: string;
        evidenceIds: string[];
        structure?: ClaimStructure;
    }>;
    verdicts: ClaimVerdict[];
    /** Claims whose verdict drifted from a prior verified state (re-audit). */
    driftCount: number;
    /** `verification.jsonl` registration, present when the journal is non-empty. */
    verification?: {
        file: string;
        sha256: string;
        entries: number;
    };
    /** `disconfirmation.jsonl` registration, present when the journal is non-empty. */
    disconfirmation?: {
        file: string;
        sha256: string;
        entries: number;
    };
    /**
     * Every sealed file other than `manifest.json`, with its hash and byte
     * length. When present, the verifier enforces this exact file list and
     * rejects unregistered files. Absent in legacy reports.
     */
    files?: ReportSealedFile[];
}
/** One sealed report file (relative path, content hash, byte length). */
export interface ReportSealedFile {
    /** Slash-separated path relative to the report directory. */
    path: string;
    /** SHA-256 hex of the file content. */
    sha256: string;
    /** Exact byte length of the file content. */
    bytes: number;
}
/** One line of `verification.jsonl` — the pre-delivery re-audit record. */
export interface VerificationEntry {
    /** The claim id. */
    claimId: string;
    /** SHA-256 of the claim text (content address). */
    claimHash: string;
    /** SHA-256 object addresses of the bound evidence snapshots. */
    evidenceHashes: string[];
    /** ISO-8601 re-audit time (the report generation time). */
    at: string;
    /** The fresh re-audit verdict. */
    status: ClaimVerdict['status'];
    /** The ledger's prior verdict status, or null when the claim was never verified. */
    priorStatus: ClaimVerdict['status'] | null;
    /** True when a prior verified verdict drifted to a non-verified re-audit. */
    drifted: boolean;
    /** Session-event anchors of the bound evidence, when any. */
    sessionRefs?: Array<{
        evidenceId: string;
        sessionId: string;
        eventRange: {
            start: number;
            end: number;
        };
    }>;
    /** True when a bound evidence snapshot was caller-supplied (origin unverified). */
    originUnverified?: true;
    /** Bound evidence ids whose origin is unverified. */
    originUnverifiedEvidenceIds?: string[];
}
/** One line of `disconfirmation.jsonl` — a falsified claim. */
export interface DisconfirmationEntry {
    /** The claim id. */
    claimId: string;
    /** SHA-256 of the claim text (content address). */
    claimHash: string;
    /** The bound evidence ids. */
    evidenceIds: string[];
    /** SHA-256 object addresses of the bound evidence snapshots. */
    evidenceHashes: string[];
    /** ISO-8601 record time (the report generation time). */
    at: string;
    /** The falsification kind: contradicted (integrity/bridge) or disproven (content). */
    status: 'contradicted' | 'disproven';
    /** The contradiction reason (from the final verdict note). */
    note: string;
}
/**
 * Build the manifest document for one sealed report. Key order is fixed by
 * construction so the serialized bytes (and therefore the seal hash) are
 * deterministic for the same inputs.
 * @param plan - the validated request plus verdicts and evidence records.
 * @param reportSha256 - the SHA-256 of the rendered report.md bytes.
 * @returns the manifest document.
 */
export declare function buildManifest(plan: ReportPlan, reportSha256: string, files?: ReportSealedFile[]): ReportManifest;
/**
 * Serialize one manifest to its exact durable bytes. The seal hash is the
 * SHA-256 of this text.
 * @param manifest - the manifest document.
 * @returns the canonical manifest.json content.
 */
export declare function serializeManifest(manifest: ReportManifest): string;
/**
 * Serialize the pre-delivery re-audit journal (`verification.jsonl`). Field
 * order is fixed by construction, so the bytes (and the manifest seal that
 * covers them) are deterministic for the same inputs.
 * @param entries - the re-audit records in claim order.
 * @returns the canonical JSONL content.
 */
export declare function serializeVerificationJournal(entries: readonly VerificationEntry[]): string;
/**
 * Serialize the falsification journal (`disconfirmation.jsonl`). Field order
 * is fixed by construction, so the bytes (and the manifest seal that covers
 * them) are deterministic for the same inputs.
 * @param entries - the falsified-claim records in claim order.
 * @returns the canonical JSONL content.
 */
export declare function serializeDisconfirmationJournal(entries: readonly DisconfirmationEntry[]): string;
//# sourceMappingURL=assemble.d.ts.map