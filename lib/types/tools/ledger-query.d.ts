/**
 * The `ledger_query` model tool (Consumer): read-only queries over the
 * evidence ledger — bindings, verdicts, and the live integrity re-check.
 * @module dsh-research-report/tools/ledger-query
 */
import type { LocalResearchReportService } from '../provider-local.js';
import type { ClaimView, EvidenceView } from '../service.js';
/** The evidence branch of the canonical value. */
interface EvidenceBranch {
    kind: 'evidence';
    evidence: EvidenceView;
}
/** The claim branch of the canonical value. */
interface ClaimBranch {
    kind: 'claim';
    claim: ClaimView;
}
/** The summary branch (no id given). */
interface SummaryBranch {
    kind: 'summary';
    evidenceCount: number;
    claimCount: number;
    verdictCount: number;
    tamperedCount: number;
    evidenceIds: string[];
    claimIds: string[];
}
/** The not-found branch (unknown id — query semantics, not an error). */
interface NotFoundBranch {
    kind: 'not-found';
    message: string;
}
/** The `ledger_query` canonical value. */
export type LedgerQueryValue = EvidenceBranch | ClaimBranch | SummaryBranch | NotFoundBranch;
/**
 * Build the `ledger_query` tool bound to the local provider.
 * @param service - the local research-report provider.
 * @returns the tool definition.
 */
export declare function makeLedgerQueryTool(service: LocalResearchReportService): import("@deepseek-ai/dsh-tools").ToolDefinition;
export {};
//# sourceMappingURL=ledger-query.d.ts.map