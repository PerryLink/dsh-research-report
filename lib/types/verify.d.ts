/**
 * Claim verification: the built-in byte-level check plus the optional numeric
 * bridge to `ctx.dataQuality`.
 *
 * Byte-level semantics (v1 is deliberately NON-semantic): every number and
 * quoted span in the claim text must be locatable VERBATIM in the bound
 * evidence snapshots. A citation that cannot be located makes the claim
 * `insufficient`; a number whose left-context label appears in the snapshot
 * followed by a DIFFERENT number makes the claim `disproven` — even when the
 * claimed number also occurs elsewhere in the snapshot under another label.
 * The check proves "the claimed literals exist in the captured bytes", nothing
 * more.
 *
 * The `CitationCheckRequest` / `CitationCheckResult` block below is BYTE-FROZEN:
 * it is the structural surface of the optional `ctx.dataQuality` service
 * (provided by the sibling dsh-data-quality plugin, consumed via `ctx.get` —
 * never imported, never injected). `scripts/verify-frozen-contract.mjs` gates
 * drift.
 *
 * @module dsh-research-report/verify
 */
import type { VerdictStatus } from './service.js';
export interface CitationCheckRequest {
    /** Workspace-relative path of the source dataset snapshot (CSV/JSON). */
    dataset: string;
    /** Citations to verify against the dataset. */
    citations: Array<{
        /** Stable id chosen by the caller, echoed back in results. */
        id: string;
        /** JSON-path-ish locator, e.g. "rows[3].nav" or "summary.annualReturn". */
        path: string;
        /** The value as cited in the document. */
        value: number | string;
        /** Optional relative tolerance for numeric comparison, e.g. 0.01 = 1%. */
        tolerance?: number;
    }>;
}
export interface CitationCheckResult {
    results: Array<{
        id: string;
        status: 'verified' | 'mismatch' | 'not-found' | 'unverifiable';
        /** Actual value found at path, when found. */
        actual?: number | string;
        /** Human-readable evidence note. */
        note?: string;
    }>;
}
/**
 * The structural surface of the optional `ctx.dataQuality` service. Declared
 * locally (never imported from the sibling package) and reached via
 * `ctx.get('dataQuality')` + an `as unknown as` assertion.
 */
export interface DataQualityBridge {
    /**
     * Verify citations against a structured dataset snapshot.
     * @param request - the dataset and its citations.
     * @returns per-citation outcomes.
     */
    verifyCitations(request: CitationCheckRequest): Promise<CitationCheckResult>;
    /**
     * Workspace-aware variant offered by newer `dsh-data-quality` providers.
     * Kept optional so older providers remain usable.
     * @param workspace - absolute workspace root that owns the dataset.
     * @param request - the dataset and its citations.
     * @returns per-citation outcomes.
     */
    verifyCitationsIn?(workspace: string, request: CitationCheckRequest): Promise<CitationCheckResult>;
}
/** One literal citation extracted from a claim text. */
export interface Citation {
    /** What kind of literal this is. */
    kind: 'number' | 'quote';
    /** The literal text that must be locatable verbatim in bound evidence. */
    text: string;
    /** Left-context label of a number citation (drives the contradiction check). */
    context?: string;
}
/**
 * Extract the trailing context label of a number citation: up to 24 characters
 * before the number, trimmed to its trailing label run. Too-short labels are
 * dropped (a weak label would false-positive the contradiction check).
 * @param text - the full claim text.
 * @param index - offset of the number in the text.
 * @returns the label, or undefined when there is no usable one.
 */
export declare function contextLabelOf(text: string, index: number): string | undefined;
/**
 * Extract every checkable citation from one claim text: number literals (with
 * their left-context labels) and quoted spans.
 * @param claimText - the claim to analyze.
 * @returns citations in first-seen order (duplicates kept once).
 */
export declare function extractCitations(claimText: string): Citation[];
/** Normalize a number literal for comparison (drop grouping commas and %). */
export declare function normalizeNumber(text: string): string;
/** The outcome of the byte-level check of one claim. */
export interface ByteCheckOutcome {
    /** The byte-level verdict. */
    status: VerdictStatus;
    /** Human-readable evidence note. */
    note: string;
    /** Citations that could not be located verbatim. */
    missing: string[];
    /** Contradiction details (`label: claimed X, snapshot says Y`). */
    contradictions: string[];
}
/**
 * Run the byte-level check of one claim against its bound evidence snapshots.
 * @param claimText - the claim text.
 * @param evidenceContents - the verbatim snapshot contents of the bound evidence.
 * @returns the outcome (never throws).
 */
export declare function verifyClaimText(claimText: string, evidenceContents: readonly string[]): ByteCheckOutcome;
/**
 * Map one bridge result set onto the verdict vocabulary. `mismatch` maps to
 * `disproven` (the dataset content explicitly falsifies the citation);
 * `not-found`/`unverifiable` map to `unverified`.
 * @param result - the dataQuality outcome.
 * @returns the mapped status plus a human-readable note.
 */
export declare function mapBridgeResults(result: CitationCheckResult): {
    status: 'verified' | 'unverified' | 'disproven';
    note: string;
};
/**
 * Combine the byte-level and bridge outcomes: `disproven` wins, then
 * `contradicted`, then `unverified`, then `insufficient`, then `verified`.
 * @param byte - the byte-level outcome.
 * @param bridge - the bridge outcome, when the numeric bridge ran.
 * @returns the combined status and a merged note.
 */
export declare function combineOutcomes(byte: ByteCheckOutcome, bridge: {
    status: 'verified' | 'unverified' | 'disproven';
    note: string;
} | undefined): {
    status: VerdictStatus;
    note: string;
};
//# sourceMappingURL=verify.d.ts.map