/**
 * The `research_trail` model tool (Consumer): a read-only claim → evidence →
 * verdict trail over the local ledger, rendered for a reviewer.
 *
 * It adds no storage and changes no ledger entry: it joins what
 * `evidence_add`/`research_report` already wrote, marks unbound claims and
 * dangling evidence explicitly, and leaves verdicts exactly as stored.
 *
 * @module dsh-research-report/tools/research-trail
 */
import type { LocalResearchReportService } from '../provider-local.js';
import type { ClaimView, EvidenceView, LedgerSummary } from '../service.js';
/** One evidence row in the trail. */
export interface TrailEvidence {
    readonly id: string;
    readonly title: string;
    readonly origin: string;
    readonly integrity: string;
    readonly bytes: number;
}
/** One claim row in the trail. */
export interface TrailClaim {
    readonly id: string;
    readonly text: string;
    readonly verdict: string;
    readonly note?: string;
    readonly evidence: readonly TrailEvidence[];
    /** True when the claim has no evidence refs (or none of them resolve). */
    readonly unbound: boolean;
}
/** The `research_trail` canonical value. */
export interface ResearchTrailValue {
    readonly ok: true;
    readonly generatedAt: string;
    readonly summary: LedgerSummary;
    readonly claims: readonly TrailClaim[];
    readonly evidence: readonly TrailEvidence[];
    /** Claim → evidence ids that are not in the ledger. */
    readonly missingEvidence: readonly {
        readonly claimId: string;
        readonly evidenceId: string;
    }[];
    readonly unboundClaims: readonly string[];
    readonly markdown: string;
}
/** Build the trail from the service views (pure; exported for tests). */
export declare function buildTrail(input: {
    summary: LedgerSummary;
    evidence: readonly EvidenceView[];
    claims: readonly ClaimView[];
    now: Date;
    limit?: number;
}): ResearchTrailValue;
/**
 * Build the `research_trail` tool.
 * @param service - the local research-report service.
 * @returns the tool definition.
 */
export declare function makeResearchTrailTool(service: LocalResearchReportService): import("@deepseek-ai/dsh-tools").ToolDefinition;
//# sourceMappingURL=research-trail.d.ts.map