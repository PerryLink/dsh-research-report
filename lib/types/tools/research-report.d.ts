/**
 * The `research_report` model tool (Consumer): assemble and seal one
 * verifiable report from ledger evidence, or — with `gather: true` — run one
 * search round over `ctx.web` and hand the candidate/gap list back to the
 * model for confirmation (never auto-assembles). Long runs may go to a
 * `research-report` background job over `ctx.jobs`.
 * @module dsh-research-report/tools/research-report
 */
import type { Context } from '@deepseek-ai/cordis';
import type { LocalResearchReportService } from '../provider-local.js';
import type { ClaimVerdict } from '../service.js';
/** The sealed branch of the canonical value. */
interface SealedValue {
    kind: 'sealed';
    reportDir: string;
    reportFile: string;
    manifestFile: string;
    sealHash: string;
    verdicts: ClaimVerdict[];
    counts: {
        verified: number;
        unverified: number;
        contradicted: number;
        insufficient: number;
        disproven: number;
    };
    evidenceCount: number;
    driftCount: number;
    truncatedEvidenceCount: number;
    bundledEvidenceCount: number;
    signatureFile?: string;
    advisoryFile?: string;
}
/** The background branch: the typed job handle. */
interface BackgroundValue {
    kind: 'background';
    jobId: string;
}
/** The gathered branch: candidates plus the explicit gap list. */
interface GatheredValue {
    kind: 'gathered';
    topic: string;
    candidates: Array<{
        url: string;
        title?: string;
        snippet?: string;
        status: 'captured' | 'uncaptured';
        evidenceId?: string;
        reason?: string;
        truncated?: true;
    }>;
    gaps: string[];
}
/** The `research_report` canonical value. */
export type ResearchReportValue = SealedValue | BackgroundValue | GatheredValue;
/** Everything the tool needs beyond the provider (the optional jobs seam). */
export interface ResearchReportToolDeps {
    /** The plugin context (for the optional `ctx.jobs` lookup). */
    ctx: Context;
    /** The local research-report provider. */
    service: LocalResearchReportService;
}
/**
 * Build the `research_report` tool bound to the local provider.
 * @param deps - the plugin context plus the provider.
 * @returns the tool definition.
 */
export declare function makeResearchReportTool(deps: ResearchReportToolDeps): import("@deepseek-ai/dsh-tools").ToolDefinition;
/** The durable presentation projection (report file paths for the UI card). */
declare function sealedMeta(value: SealedValue): {
    kind: 'sealed';
    reportFile: string;
    manifestFile: string;
    sealHash: string;
    counts: SealedValue['counts'];
};
export { sealedMeta };
//# sourceMappingURL=research-report.d.ts.map