/**
 * The `evidence_add` model tool (Consumer): register one evidence snapshot in
 * the ledger. `content` given inline is used verbatim; absent, the origin is
 * captured — a URL through the `ctx.web` seam, a workspace path from disk.
 * @module dsh-research-report/tools/evidence-add
 */
import type { LocalResearchReportService } from '../provider-local.js';
import type { SourceFileMetadata } from '../service.js';
/** The canonical success value. */
interface EvidenceAddSuccess {
    ok: true;
    evidenceId: string;
    hash: string;
    bytes: number;
    title: string;
    origin: string;
    capturedAt: string;
    deduplicated: boolean;
    /** True when the plugin captured the bytes from `origin` (URL fetch / file read). */
    originVerified?: true;
    /** True when `content` was supplied inline: the origin string is asserted, not verified. */
    originUnverified?: true;
    /** The originally requested URL when a redirect changed the final origin. */
    requestedOrigin?: string;
    /** HTTP status code of a captured web response. */
    originStatus?: number;
    /** True when the fetch provider capped the captured snapshot. */
    originTruncated?: true;
    /** Decoded body kind of a captured web response. */
    originContentKind?: 'html' | 'text';
    /** True when the sessionRef range was resolved through ctx.sessionQuery and checked. */
    sessionRefVerified?: true;
    /** Deterministic projection version used for a verified sessionRef. */
    sessionProjectionVersion?: string;
    /** Original source file preserved in the ledger's binary CAS. */
    sourceFile?: SourceFileMetadata;
}
/** The canonical domain-failure value (capability absence still throws). */
interface EvidenceAddFailure {
    ok: false;
    error: {
        code: string;
        message: string;
    };
}
/** The `evidence_add` canonical value. */
export type EvidenceAddValue = EvidenceAddSuccess | EvidenceAddFailure;
/**
 * Build the `evidence_add` tool bound to the local provider.
 * @param service - the local research-report provider.
 * @returns the tool definition.
 */
export declare function makeEvidenceAddTool(service: LocalResearchReportService): import("@deepseek-ai/dsh-tools").ToolDefinition;
export {};
//# sourceMappingURL=evidence-add.d.ts.map