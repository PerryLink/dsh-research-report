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
import { isFiberLive } from '@perrylink/dsh-core/runtime/lifecycle';
import { resolveConfig } from "./config.js";
import { LocalResearchReportService } from "./provider-local.js";
import { makeEvidenceAddTool } from "./tools/evidence-add.js";
import { makeLedgerQueryTool } from "./tools/ledger-query.js";
import { makeResearchTrailTool } from "./tools/research-trail.js";
import { makeResearchReportTool } from "./tools/research-report.js";
import { registerResearchReportCommands } from "./commands.js";
export const name = 'research-report';
/**
 * Public services only. `web` (evidence capture) and `jobs` (background
 * assembly) are deliberately OPTIONAL and resolved with `ctx.get` at call
 * time: a composition without them still mounts, and the affected paths fail
 * loud with an explicit reason.
 */
export const inject = ['tools', 'systemPrompt'];
export { Config, resolveConfig } from "./config.js";
export { VERSION } from "./version.js";
export { ResearchReportService, RESEARCH_REPORT_SIBLING_API_VERSION } from "./service.js";
export { EvidenceLedger, LedgerError, sha256Of } from "./ledger.js";
export { isDoiOrigin, normalizeDoi, validateDoi } from "./doi.js";
export { combineOutcomes, contextLabelOf, extractCitations, mapBridgeResults, normalizeNumber, verifyClaimText, } from "./verify.js";
export { CONTRADICTED_MARK, DISPROVEN_MARK, INSUFFICIENT_MARK, MANIFEST_SCHEMA, RequestValidationError, UNVERIFIED_MARK, buildManifest, configFingerprint, renderReportMarkdown, serializeDisconfirmationJournal, serializeManifest, serializeVerificationJournal, slugify, validateAssembleRequest, versionIdOf, } from "./assemble.js";
export { CaptureError, GATHER_DEPTH_RESULTS, captureFromFile, captureFromWeb, captureSnapshot, gatherCandidates, isUrlOrigin, resolveWorkspacePath, toWorkspaceRelative, } from "./gather.js";
export { SESSION_PROJECTION_VERSION, projectSessionEvents } from "./session-evidence.js";
export { ADVISORY_FILE, ADVISORY_SCHEMA, buildAdvisoryPrompt, parseAdvisoryOutput, serializeAdvisoryReview } from "./advisory.js";
export { combineStructureOutcome, validateClaimStructure, verifyClaimStructure } from "./structured-claims.js";
export { SIGNATURE_SCHEMA, publicKeyFingerprint, signManifestText, verifyManifestSignature } from "./signature.js";
export { manifestHasBundledEvidence } from "./verify-sealed.js";
export { renderMachineCheckMarkdown, verifySealedReport, SARIF_SCHEMA, VERIFIER_TOOL, buildVerificationReport, renderVerificationJson, renderSarif } from "./verify-sealed.js";
export { LocalResearchReportService, ResearchReportError, SealBlockedError } from "./provider-local.js";
export { checkSsrfWithDns, isBlockedIpAddress, ssrfViolationForUrl } from "./ssrf.js";
export { parseCsvTable, verifyCsvCellAnchor } from "./csv-anchor.js";
/** The short prompt section: one role statement plus the workflow. */
const PROMPT_SECTION = [
    'You have a verifiable research-report engine (dsh-research-report) whose reports prove every claim against stored evidence bytes.',
    'When asked for a research deliverable: register evidence snapshots with evidence_add (URL, DOI, or workspace path; DOI evidence needs inline content plus optional journal/year; a sessionRef can capture a session event range through ctx.sessionQuery), then call research_report with sections whose paragraphs cite claim ids bound to those evidence ids. Every claim is verified against the stored snapshot bytes; unverified, insufficient, contradicted, or disproven claims stay visibly marked in the sealed report — never paper over them. ledger_query reads bindings and verdicts back; research_trail renders the full claim → evidence → verdict trail for review. After sealing, if a present tool is available, present the report and manifest files so the UI lists both deliverables.',
].join('\n');
/**
 * Mount the engine: resolve config (fail loud), construct the local provider
 * (registering `ctx.researchReport` on this fiber), register the four tools,
 * and contribute the short prompt section.
 * @param ctx - the plugin context (host).
 * @param config - raw plugin config.
 */
export function apply(ctx, config) {
    if (!isFiberLive(ctx))
        return;
    const fiber = ctx.fiber;
    const resolved = resolveConfig(config);
    const logger = ctx.logger('research-report');
    if (!resolved.enabled) {
        logger.info('disabled: enabled is false — no service, tools, or prompt section are mounted');
        return;
    }
    // Service Provider — the provider registers itself as ctx.researchReport on
    // construction and is unregistered with this fiber (Service base semantics).
    const service = new LocalResearchReportService(ctx, resolved, process.cwd());
    ctx.effect(() => ctx.tools.register(makeEvidenceAddTool(service)), 'research-report: evidence_add tool');
    ctx.effect(() => ctx.tools.register(makeResearchReportTool({ ctx, service })), 'research-report: research_report tool');
    ctx.effect(() => ctx.tools.register(makeLedgerQueryTool(service)), 'research-report: ledger_query tool');
    ctx.effect(() => ctx.tools.register(makeResearchTrailTool(service)), 'research-report: research_trail tool');
    // Optional human command surface: active only when the composition mounts
    // ctx.commands, so service-only profiles keep the same inject contract.
    ctx.inject(['commands'], (commandCtx) => {
        const cmdFiber = commandCtx.fiber;
        if (fiber?.isDisposed || fiber?.signal?.aborted || cmdFiber?.isDisposed || cmdFiber?.signal?.aborted)
            return;
        registerResearchReportCommands(commandCtx, service);
    });
    ctx.effect(() => ctx.systemPrompt.section({
        name: 'dsh-research-report:workflow',
        order: 10,
        text: PROMPT_SECTION,
    }), 'research-report: prompt section');
}
//# sourceMappingURL=index.js.map