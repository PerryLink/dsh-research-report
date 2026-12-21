/**
 * Pure advisory-review support: prompt construction, bounded model-output
 * parsing, and the separate non-authoritative advisory document. Advisory
 * findings never enter the manifest, seal, verdicts, or CLI `ok`.
 * @module dsh-research-report/advisory
 */
/** Schema tag of the non-authoritative advisory file. */
export declare const ADVISORY_SCHEMA = "dsh-research-report/advisory@v1";
/** File name written beside a sealed report when advisory review is enabled. */
export declare const ADVISORY_FILE = "advisory-review.json";
/** Lifecycle state of one advisory review. */
export type AdvisoryStatus = 'completed' | 'unparsed' | 'failed' | 'cancelled' | 'skipped';
/** One model opinion about one registered claim. */
export interface AdvisoryFinding {
    claimId: string;
    assessment: 'supports' | 'concern' | 'unclear';
    note: string;
}
/** Bounded summary of the prompt sent to the model. */
export interface AdvisoryInputSummary {
    bytes: number;
    truncated: boolean;
    promptSha256: string;
}
/** The advisory-review.json document (never part of the deterministic seal). */
export interface AdvisoryReview {
    schema: typeof ADVISORY_SCHEMA;
    layer: 'advisory';
    authority: 'non-authoritative-model-opinion';
    reportDir: string;
    sealHash: string;
    generatedAt: string;
    trigger: 'post-seal-job';
    status: AdvisoryStatus;
    model?: {
        provider: string;
        model: string;
    };
    summary?: string;
    findings?: AdvisoryFinding[];
    droppedFindings?: number;
    rawText?: string;
    input?: AdvisoryInputSummary;
    error?: {
        code: string;
        message: string;
    };
}
/** One claim summary included in the advisory prompt. */
export interface AdvisoryPromptClaim {
    id: string;
    text: string;
    status: string;
    note?: string;
}
/** Built prompt plus its exact input summary. */
export interface AdvisoryPrompt {
    text: string;
    bytes: number;
    truncated: boolean;
    promptSha256: string;
    claimIds: string[];
}
/**
 * Build the advisory prompt from the sealed report and its claim/verdict
 * summary. The model receives no tools and is asked for one strict JSON object.
 * The prompt is capped at `maxInputBytes`; truncation is explicit.
 * @param options - report text, seal, claims, and the input cap.
 * @returns the prompt plus exact input metadata.
 */
export declare function buildAdvisoryPrompt(options: {
    reportText: string;
    sealHash: string;
    claims: readonly AdvisoryPromptClaim[];
    maxInputBytes: number;
}): AdvisoryPrompt;
/** Parsed model output (always advisory, never a verdict). */
export interface ParsedAdvisoryOutput {
    status: 'completed' | 'unparsed';
    summary?: string;
    findings?: AdvisoryFinding[];
    droppedFindings?: number;
    error?: string;
}
/**
 * Parse the model's one-shot output with a small, strict whitelist. Unknown
 * claim ids, malformed findings, and excess findings are dropped and counted.
 * @param rawText - raw model text.
 * @param knownClaimIds - registered claim ids the report may discuss.
 * @returns bounded findings or an unparsed status with a stable reason.
 */
export declare function parseAdvisoryOutput(rawText: string, knownClaimIds: ReadonlySet<string>): ParsedAdvisoryOutput;
/** Serialize an advisory document in a stable, human-readable form. */
export declare function serializeAdvisoryReview(review: AdvisoryReview): string;
//# sourceMappingURL=advisory.d.ts.map