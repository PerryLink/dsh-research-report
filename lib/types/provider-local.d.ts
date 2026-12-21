/**
 * The local Provider of the research-report seam: assembles the filesystem
 * evidence ledger, the byte-level verifier, the optional numeric bridge, and
 * the sealing renderer into the `ctx.researchReport` service implementation.
 * @module dsh-research-report/provider-local
 */
import type { Context } from '@deepseek-ai/cordis';
import type { Session } from '@deepseek-ai/dsh-session';
import type { ResolvedConfig } from './config.js';
import type { GatherOutcome } from './gather.js';
import { ResearchReportService } from './service.js';
import type { AddEvidenceInput, AssembleContext, AssembleReportDetail, AssembleReportRequest, AssembleReportResult, ClaimVerdict, ClaimView, EvidenceIntegrity, EvidenceRecord, EvidenceView, LedgerSummary, VerdictStatus } from './service.js';
import type { SealedVerificationResult } from './verify-sealed.js';
/** A loud provider failure with a machine-routable code. */
export declare class ResearchReportError extends Error {
    /** The machine-routable failure code. */
    readonly code: 'EVIDENCE_TOO_LARGE' | 'CLAIM_UNKNOWN' | 'LEDGER' | 'INVALID_DOI' | 'MISSING_JOURNAL_METADATA' | 'INVALID_SESSION_REF' | 'MISSING_CONTENT' | 'SESSION_QUERY_UNAVAILABLE' | 'SESSION_REF_MISMATCH' | 'SESSION_NOT_FOUND' | 'REMOTE_HOST_UNSUPPORTED' | 'SIGNING_FAILED' | 'SOURCE_TEXT_REQUIRED' | 'SOURCE_FILE_OUTSIDE_WORKSPACE' | 'SOURCE_FILE_UNREADABLE' | 'SOURCE_FILE_TOO_LARGE';
    constructor(code: ResearchReportError['code'], message: string);
}
/** One sealed report discovered by the report-root index. */
export interface SealedReportSummary {
    /** Absolute report directory. */
    reportDir: string;
    /** Absolute `report.md` path. */
    reportFile: string;
    /** Absolute `manifest.json` path. */
    manifestFile: string;
    /** SHA-256 of the manifest bytes. */
    sealHash: string;
    topic: string;
    title: string;
    generatedAt: string;
    evidenceCount: number;
    claimCount: number;
    /** Counts per recorded verdict status. */
    verdicts: Record<VerdictStatus, number>;
    /** Number of evidence files bundled in the report directory. */
    bundledEvidenceFiles: number;
}
/** Report-index scan result (valid reports plus unreadable/invalid manifest problems). */
export interface SealedReportScan {
    reportRoot: string;
    reports: SealedReportSummary[];
    problems: Array<{
        reportDir: string;
        reason: string;
    }>;
}
/**
 * A fail-loud pre-seal interception: the pre-delivery re-audit surfaced hard
 * failure signals (verdict drift, tampered/missing bound evidence, or an
 * audit-journal serialization failure), so the report is not sealed.
 */
export declare class SealBlockedError extends Error {
    /** The machine-routable failure code. */
    readonly code = "SEAL_BLOCKED";
    /** The concrete blocking reasons. */
    readonly reasons: string[];
    constructor(reasons: string[]);
}
/**
 * The local `ctx.researchReport` implementation. Everything durable lives in
 * the filesystem ledger; the service adds policy (caps), verification, and
 * sealing on top.
 */
export declare class LocalResearchReportService extends ResearchReportService {
    /** Per-root ledgers, cached so each keeps its own write queue. */
    private readonly ledgers;
    /** The resolved plugin config. */
    private readonly config;
    /** Absolute workspace root for local capture and path display. */
    private readonly workspaceRoot;
    /**
     * @param ctx - the plugin context.
     * @param config - the resolved plugin config.
     * @param workspaceRoot - absolute workspace root (the harness cwd).
     */
    constructor(ctx: Context, config: ResolvedConfig, workspaceRoot: string);
    /** The web seam, resolved at call time (HMR-safe; may be absent). */
    private get web();
    /** The optional numeric bridge, resolved at call time (never injected). */
    private get dataQuality();
    /** Capture dependencies for the gather/capture paths. */
    private captureDeps;
    /**
     * Resolve the workspace root for one call. An explicit `workspaceRoot`
     * config wins; otherwise the host's session-scoped working directory is
     * used (on DSH Desktop that is the project, not the profile directory the
     * main process runs in); only then fall back to the launch cwd captured at
     * mount. A session bound to a remote execution host fails loudly instead of
     * silently using the local path.
     * @param session - the calling session, when the tool has one.
     * @returns an absolute workspace root.
     */
    private workspaceRootFor;
    /**
     * Resolve a configured ledger/report root against the calling session's
     * workspace root. Absolute configured roots stay absolute; relative roots
     * move with the session (and fall back to the launch cwd without a session).
     */
    private resolveRootAt;
    /** Resolve the ledger for one session, caching one instance per root. */
    private ledgerFor;
    /** Resolve the report root for one session. */
    private reportRootFor;
    /**
     * Scan the session's report root for sealed reports and return a newest-first
     * index. Corrupt or unreadable manifests become explicit problems instead of
     * failing the whole command; a missing report root is simply empty.
     * @param session - the calling session, when known.
     * @returns the index plus any manifest problems.
     */
    scanSealedReports(session?: Session): Promise<SealedReportScan>;
    /**
     * Resolve one session-event range through the optional `ctx.sessionQuery`
     * service into a deterministic text projection. Returns undefined when the
     * service is not mounted; throws when the range is invalid/empty, avoiding
     * silently storing an unverified anchor.
     */
    private resolveSessionProjection;
    /**
     * Read one original source file from the session workspace for preservation
     * in the ledger's binary CAS. The path is confined by the same realpath
     * guard as text workspace capture, and the configured size cap is checked
     * before the file is loaded.
     */
    private readSourceFile;
    /**
     * Sign one manifest with the configured Ed25519 key, if external signing is
     * enabled. The key is read only for this operation; no private key material
     * enters the report directory. A configured key that cannot be read or used
     * fails the seal before any report directory is created.
     */
    private signReportManifest;
    /**
     * Register one evidence snapshot. Over-size content is refused loudly;
     * same-content registrations dedupe. DOI-typed origins are validated
     * deterministically (zero network) and, when `requireJournalMetadata` is on,
     * must carry journal + year.
     * @param input - the snapshot and its provenance.
     * @param session - the owning session (audit event), when known.
     * @returns the durable record and whether this call created it.
    */
    addEvidence(input: AddEvidenceInput, session?: Session): Promise<{
        record: EvidenceRecord;
        deduplicated: boolean;
    }>;
    /**
     * Capture one origin (URL via ctx.web, workspace path via fs) and register
     * it. Provider-internal helper for the tools layer.
     * @param origin - URL or workspace path.
     * @param title - display title (defaults to the origin).
     * @param signal - caller cancellation.
     * @param session - the owning session (audit event), when known.
     * @returns the durable record and whether this call created it.
     */
    captureAndRegister(origin: string, title: string | undefined, signal?: AbortSignal, session?: Session): Promise<{
        record: EvidenceRecord;
        deduplicated: boolean;
    }>;
    /**
     * Run one topic gather: search + snapshot capture + registration. Never
     * auto-assembles; uncaptured sources land in the gap list.
     * @param topic - the research topic.
     * @param depth - quick | standard | deep.
     * @param signal - caller cancellation.
     * @param session - the owning session (audit events), when known.
     * @returns candidates plus gaps.
     */
    gather(topic: string, depth: 'quick' | 'standard' | 'deep', signal?: AbortSignal, session?: Session): Promise<GatherOutcome>;
    /**
     * Verify one registered claim against its bound snapshots: integrity first
     * (tampered/missing ⇒ contradicted), then the byte-level check, then the
     * optional numeric bridge. The verdict is written back to the ledger.
     * @param claimId - the claim to verify.
     * @param session - the owning session (audit event), when known.
     * @returns the fresh verdict.
     */
    verifyClaim(claimId: string, session?: Session): Promise<ClaimVerdict>;
    /** Compute the verdict for one claim registration (no writeback). */
    private verifyRegistration;
    /**
     * Assemble and seal one report over the frozen cross-plugin surface. The
     * three-state verdict vocabulary is preserved for sibling plugins: an
     * `insufficient` claim folds to `unverified` here (the richer verdict stays
     * in the manifest and the in-package detail result).
     * @param request - the frozen assemble request.
     * @param context - optional assemble context (owning session for events).
     * @returns the sealed directory, the seal hash, and the three-state verdicts.
     */
    assemble(request: AssembleReportRequest, context?: AssembleContext): Promise<AssembleReportResult>;
    /**
     * Assemble and seal one report with the full in-package result. Before
     * delivery every bound claim is re-audited offline against the current
     * snapshot bytes (same byte-level + numeric-bridge mechanism as `verifyClaim`),
     * the re-audit is journaled to `verification.jsonl`, falsified claims are
     * journaled to `disconfirmation.jsonl`, and a claim whose stored verdict was
     * `verified` but whose re-audit no longer confirms is marked `contradicted`
     * (drift) and counted in the report summary.
     * @param request - the frozen assemble request.
     * @param context - optional assemble context (owning session for events).
     * @returns the sealed directory, the seal hash, the full verdicts, and the drift count.
     */
    assembleDetailed(request: AssembleReportRequest, context?: AssembleContext, options?: {
        signal?: AbortSignal;
    }): Promise<AssembleReportDetail>;
    /**
     * Spawn the optional read-only verifier job over `ctx.jobs`; return the
     * re-verification status line written into `verifier-note.md`. Without a jobs
     * seam the re-verification is skipped gracefully (the machine check still
     * ran).
     * @param reportDir - the sealed report directory.
     * @param expectedSealHash - the seal hash to recompute against.
     * @param notePath - the `verifier-note.md` path the job appends to.
     * @returns the status line.
     */
    private spawnVerifier;
    /**
     * Optionally start one non-authoritative advisory model job after sealing.
     * Routing is captured now (never a global default); any missing route,
     * service, or job seam produces an explicit skipped advisory file. Failure
     * to schedule never undoes the already-durable seal.
     */
    private scheduleAdvisoryReview;
    /**
     * Deterministically verify a sealed report directory: recompute the seal and
     * audit hashes and re-run the byte-level + integrity claim check. Zero
     * network, zero model — the fallback that always runs at seal time.
     * @param reportDir - the sealed report directory.
     * @param expectedSealHash - the seal hash returned at assemble time.
     * @returns the verification result.
     */
    verifySealedReport(reportDir: string, expectedSealHash: string, session?: Session): Promise<SealedVerificationResult>;
    /** Deterministic verifier over one sealed report with an explicit ledger. */
    private verifySealedReportWithLedger;
    /** Allocate the next versioned report directory for one topic (UTC clock). */
    private freshReportDir;
    /**
     * Read one evidence item (re-hashed on read).
     * @param evidenceId - the ledger id.
     * @returns the view, or undefined when unknown.
     */
    getEvidence(evidenceId: string, session?: Session): Promise<EvidenceView | undefined>;
    /**
     * Read one snapshot's bytes (re-hashed on read).
     * @param evidenceId - the ledger id.
     * @returns content plus integrity, or undefined when unknown.
     */
    readEvidenceContent(evidenceId: string, session?: Session): Promise<{
        content: string;
        integrity: EvidenceIntegrity;
    } | undefined>;
    /**
     * Read one claim with its latest verdict.
     * @param claimId - the claim id.
     * @returns the view, or undefined when unknown.
     */
    getClaim(claimId: string, session?: Session): Promise<ClaimView | undefined>;
    /**
     * List every registered evidence item (re-hashed on read).
     * @returns all evidence views in registration order.
     */
    listEvidence(session?: Session): Promise<EvidenceView[]>;
    /**
     * List every registered claim with its latest verdict.
     * @returns all claim views in registration order.
     */
    listClaims(session?: Session): Promise<ClaimView[]>;
    /**
     * Aggregate ledger counts (evidence re-hashed for the tamper count).
     * @returns the summary.
     */
    summarize(session?: Session): Promise<LedgerSummary>;
}
//# sourceMappingURL=provider-local.d.ts.map