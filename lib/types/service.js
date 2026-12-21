/**
 * Service Definition of the verifiable research-report seam (`ctx.researchReport`).
 *
 * Three roles in one package (they evolve together): this file owns the
 * Definition — the frozen `assemble` contract, the evidence/claim vocabulary,
 * and the typed session events; `provider-local.ts` owns the local Provider
 * (filesystem ledger + byte-level verification); `tools/` owns the model-facing
 * Consumers; `commands.ts` and `client.js` own the optional human/browser surfaces.
 *
 * The `ReportSectionInput` / `EvidenceInput` / `AssembleReportRequest` /
 * `AssembleReportResult` block below is BYTE-FROZEN: sibling plugins
 * (dsh-industry-research) consume `ctx.researchReport.assemble` against this
 * exact text. `scripts/verify-frozen-contract.mjs` gates drift.
 *
 * ── Sibling-facing surfaces (both supported) ────────────────────────────────
 * Two seams are contractual for out-of-tree consumers. Pick by integration
 * style, not by convenience:
 *
 * 1. In-process: `ctx.researchReport.assemble()` returns the frozen
 *    `AssembleReportResult` above. `reportDir` is the sealed directory;
 *    `report.md` and `manifest.json` are its fixed entry files.
 * 2. Event-driven: the `tool/result` event for `name === 'research_report'`
 *    carries `meta.reportFile` / `meta.manifestFile` — absolute, resolved paths
 *    of those same two artifacts, plus `meta.kind === 'sealed'`, `meta.sealHash`,
 *    and the recorded `meta.counts` (verified / unverified / contradicted /
 *    insufficient / disproven), present only when the result is sealed. The
 *    projection is durable and replay-safe; its fields are additive-only and
 *    `reportFile`/`manifestFile` are never renamed, so a consumer that joins
 *    `tool/call` to `tool/result` may depend on them. The browser result card
 *    reads this projection through the keyed `tool.call.toolview` slot.
 *
 * The meta projection exists for consumers that cannot reproduce this plugin's
 * cwd resolution; consumers that call the service directly should use
 * `reportDir`. Both stay stable across minor versions.
 *
 * @module dsh-research-report/service
 */
import { Service } from '@deepseek-ai/cordis';
/**
 * Version of the additive, session-aware sibling surface. `assemble` remains
 * the separately frozen v1 contract; this version covers the optional-session
 * extensions to the evidence/claim/ledger methods.
 */
export const RESEARCH_REPORT_SIBLING_API_VERSION = '2';
/**
 * The verifiable research-report service (`ctx.researchReport`).
 *
 * `assemble` is the frozen cross-plugin surface: validate the request, verify
 * every claim against the ledger's immutable snapshots, render `report.md`
 * (unverified/contradicted claims stay visibly marked in the body), write
 * `manifest.json`, and seal the directory with the manifest's SHA-256.
 */
export class ResearchReportService extends Service {
    /** Version of the additive sibling surface exposed by this provider. */
    apiVersion = RESEARCH_REPORT_SIBLING_API_VERSION;
    constructor(ctx) {
        super(ctx, 'researchReport');
    }
}
//# sourceMappingURL=service.js.map