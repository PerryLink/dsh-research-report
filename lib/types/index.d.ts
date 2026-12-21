/**
 * `dsh-research-report` — a domain-agnostic verifiable research-report engine
 * for DeepSeek Harness. A content-addressed evidence ledger (claim ↔ snapshot
 * binding, tamper-evident) plus versioned sealed reports: every claim carries
 * a verification verdict, and the manifest hash seals the report directory.
 * Retrieval orchestration is deliberately NOT re-implemented here — evidence
 * gathering reuses the official `ctx.web` seam and long runs ride `ctx.jobs`.
 *
 * One package carries the complete capability seam: `service.ts` is the
 * Service Definition (`ctx.researchReport`, with the byte-frozen assemble
 * contract), `provider-local.ts` is the local Provider, `tools/` the
 * model-facing Consumers, and `commands.ts` / `client.js` the optional human
 * and browser surfaces.
 *
 * Function plugin — no default export (the Loader unwraps
 * `exports.default ?? exports`, and a stray default would discard
 * `name`/`inject`/`Config`/`apply`).
 * @module dsh-research-report
 */
import type { Context } from '@deepseek-ai/cordis';
import { Config } from './config.js';
export declare const name = "research-report";
/**
 * Public services only. `web` (evidence capture) and `jobs` (background
 * assembly) are deliberately OPTIONAL and resolved with `ctx.get` at call
 * time: a composition without them still mounts, and the affected paths fail
 * loud with an explicit reason.
 */
export declare const inject: string[];
export { Config, resolveConfig } from './config.js';
export type { ResolvedConfig } from './config.js';
export { VERSION } from './version.js';
export { ResearchReportService, RESEARCH_REPORT_SIBLING_API_VERSION } from './service.js';
export type { AddEvidenceInput, AssembleContext, AssembleReportDetail, AssembleReportRequest, AssembleReportResult, ClaimRegistration, ClaimVerdict, ClaimStructure, ClaimView, EvidenceInput, EvidenceIntegrity, EvidenceRecord, EvidenceView, LedgerSummary, ReportSectionInput, SessionRef, SourceFileMetadata, StoredVerdict, VerdictStatus, } from './service.js';
export { EvidenceLedger, LedgerError, sha256Of } from './ledger.js';
export type { LedgerClaimLine, LedgerDisproofLine, LedgerIndexLine, LedgerVerdictLine } from './ledger.js';
export { isDoiOrigin, normalizeDoi, validateDoi } from './doi.js';
export type { DoiValidation } from './doi.js';
export { combineOutcomes, contextLabelOf, extractCitations, mapBridgeResults, normalizeNumber, verifyClaimText, } from './verify.js';
export type { ByteCheckOutcome, Citation, CitationCheckRequest, CitationCheckResult, DataQualityBridge, } from './verify.js';
export { CONTRADICTED_MARK, DISPROVEN_MARK, INSUFFICIENT_MARK, MANIFEST_SCHEMA, RequestValidationError, UNVERIFIED_MARK, buildManifest, configFingerprint, renderReportMarkdown, serializeDisconfirmationJournal, serializeManifest, serializeVerificationJournal, slugify, validateAssembleRequest, versionIdOf, } from './assemble.js';
export type { DisconfirmationEntry, ReportManifest, ReportPlan, VerificationEntry } from './assemble.js';
export { CaptureError, GATHER_DEPTH_RESULTS, captureFromFile, captureFromWeb, captureSnapshot, gatherCandidates, isUrlOrigin, resolveWorkspacePath, toWorkspaceRelative, } from './gather.js';
export type { CaptureDeps, GatherCandidate, GatherOutcome } from './gather.js';
export { SESSION_PROJECTION_VERSION, projectSessionEvents } from './session-evidence.js';
export { ADVISORY_FILE, ADVISORY_SCHEMA, buildAdvisoryPrompt, parseAdvisoryOutput, serializeAdvisoryReview } from './advisory.js';
export type { AdvisoryFinding, AdvisoryInputSummary, AdvisoryPrompt, AdvisoryReview, AdvisoryStatus } from './advisory.js';
export { combineStructureOutcome, validateClaimStructure, verifyClaimStructure } from './structured-claims.js';
export { SIGNATURE_SCHEMA, publicKeyFingerprint, signManifestText, verifyManifestSignature } from './signature.js';
export type { SignatureFile, SignatureVerification } from './signature.js';
export { manifestHasBundledEvidence } from './verify-sealed.js';
export { renderMachineCheckMarkdown, verifySealedReport, SARIF_SCHEMA, VERIFIER_TOOL, buildVerificationReport, renderVerificationJson, renderSarif } from './verify-sealed.js';
export type { AdvisoryReport, SealedVerificationClaim, SealedVerificationDeps, SealedVerificationResult, SignatureReport, VerificationReport } from './verify-sealed.js';
export { LocalResearchReportService, ResearchReportError, SealBlockedError } from './provider-local.js';
export type { SealedReportScan, SealedReportSummary } from './provider-local.js';
export { checkSsrfWithDns, isBlockedIpAddress, ssrfViolationForUrl } from './ssrf.js';
export type { DnsLookupFn } from './ssrf.js';
export { parseCsvTable, verifyCsvCellAnchor } from './csv-anchor.js';
export type { CsvCellAnchor, CsvCellVerification } from './csv-anchor.js';
/**
 * Mount the engine: resolve config (fail loud), construct the local provider
 * (registering `ctx.researchReport` on this fiber), register the four tools,
 * and contribute the short prompt section.
 * @param ctx - the plugin context (host).
 * @param config - raw plugin config.
 */
export declare function apply(ctx: Context, config: Config): void;
//# sourceMappingURL=index.d.ts.map