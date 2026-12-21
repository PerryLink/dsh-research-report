/**
 * Evidence capture: URL snapshots via the `ctx.web` seam, workspace file
 * snapshots via `node:fs` — never a direct `fetch` (provider selection and the
 * WebError taxonomy stay with the seam), never a path outside the workspace.
 * @module dsh-research-report/gather
 */
import type { WebRuntime } from '@deepseek-ai/dsh-web';
/** Capture failure codes surfaced to the tools layer. */
export type CaptureErrorCode = 'WEB_UNAVAILABLE' | 'FETCH_FAILED' | 'FETCH_STATUS' | 'FETCH_TIMEOUT' | 'ORIGIN_UNREADABLE' | 'ORIGIN_OUTSIDE_WORKSPACE' | 'EVIDENCE_TOO_LARGE' | 'SSRF_BLOCKED';
/** A loud capture failure with a machine-routable code (also in the message). */
export declare class CaptureError extends Error {
    /** The machine-routable failure code. */
    readonly code: CaptureErrorCode;
    constructor(code: CaptureErrorCode, message: string);
}
/** Whether the origin is an HTTP(S) URL (vs a workspace path). */
export declare function isUrlOrigin(origin: string): boolean;
/** Everything the capture paths need. */
export interface CaptureDeps {
    /** The web seam, when the composition mounts it. */
    web: WebRuntime | undefined;
    /** Fetch deadline (ms). */
    fetchTimeoutMs: number;
    /** Absolute workspace root; local reads never escape it. */
    workspaceRoot: string;
    /** Provider route of the calling model request, when known. */
    llmProvider?: string;
    /** Optional pre-read byte cap for workspace file capture. */
    maxEvidenceBytes?: number;
}
/** One captured snapshot. */
export interface CapturedSnapshot {
    /** The verbatim snapshot bytes as UTF-8 text. */
    content: string;
    /** The effective origin (final URL after redirects, or the workspace-relative path). */
    origin: string;
    /** The originally requested URL when a redirect changed the final URL. */
    requestedOrigin?: string;
    /** HTTP status code of a fetched response. */
    statusCode?: number;
    /** True when the fetch provider capped the response body. */
    truncated?: true;
    /** Decoded body kind reported by the fetch provider. */
    contentKind?: 'html' | 'text';
}
/**
 * Resolve a workspace-relative origin to an absolute path inside the
 * workspace. Both sides are resolved before comparison (Windows backslash
 * trap) and the prefix check is segment-aware.
 * @param workspaceRoot - absolute workspace root.
 * @param origin - the workspace-relative (or absolute) origin.
 * @returns the absolute in-workspace path.
 */
export declare function resolveWorkspacePath(workspaceRoot: string, origin: string): string;
/** Relativize an absolute in-workspace path for display/durable records. */
export declare function toWorkspaceRelative(workspaceRoot: string, absolute: string): string;
/**
 * Capture one URL snapshot through the web seam.
 * @param deps - web seam, deadline, workspace root.
 * @param url - the URL to fetch.
 * @param signal - caller cancellation.
 * @returns the snapshot (throws {@link CaptureError} on every failure).
 */
export declare function captureFromWeb(deps: CaptureDeps, url: string, signal?: AbortSignal): Promise<CapturedSnapshot>;
/**
 * Capture one workspace file snapshot.
 * @param deps - workspace root (the web fields are unused here).
 * @param origin - the workspace-relative path.
 * @returns the snapshot (throws {@link CaptureError} when unreadable).
 */
export declare function captureFromFile(deps: CaptureDeps, origin: string): Promise<CapturedSnapshot>;
/**
 * Capture one snapshot from any supported origin.
 * @param deps - web seam, deadline, workspace root.
 * @param origin - URL or workspace path.
 * @param signal - caller cancellation.
 * @returns the snapshot.
 */
export declare function captureSnapshot(deps: CaptureDeps, origin: string, signal?: AbortSignal): Promise<CapturedSnapshot>;
/** Search depth → how many sources are fetched for snapshot capture. */
export declare const GATHER_DEPTH_RESULTS: {
    readonly quick: 3;
    readonly standard: 5;
    readonly deep: 8;
};
/** The gather depth knob. */
export type GatherDepth = keyof typeof GATHER_DEPTH_RESULTS;
/** One gathered source and whether its snapshot landed in the ledger. */
export interface GatherCandidate {
    /** The source URL. */
    url: string;
    /** Provider title, when given. */
    title?: string;
    /** Provider snippet, when given. */
    snippet?: string;
    /** `captured` entries carry the ledger evidence id. */
    status: 'captured' | 'uncaptured';
    /** Ledger evidence id (captured only). */
    evidenceId?: string;
    /** Why the snapshot could not be captured (uncaptured only). */
    reason?: string;
    /** True when the fetch provider capped the captured snapshot. */
    truncated?: true;
}
/** The gather outcome: candidates plus an explicit gap list for the model. */
export interface GatherOutcome {
    /** The searched topic. */
    topic: string;
    /** Every source the search returned, with capture status. */
    candidates: GatherCandidate[];
    /** Explicit gaps the model should close before assembling. */
    gaps: string[];
}
/**
 * Run one search over the topic and capture snapshots for the top sources.
 * Captured snapshots are registered through `register`; uncaptured sources
 * land in the gap list with their reason — gathering never fabricates
 * evidence and never auto-assembles.
 * @param deps - web seam, deadline, workspace root.
 * @param topic - the research topic.
 * @param depth - quick | standard | deep.
 * @param signal - caller cancellation.
 * @param register - ledger registration callback for captured snapshots.
 * @returns candidates plus gaps.
 */
export declare function gatherCandidates(deps: CaptureDeps, topic: string, depth: GatherDepth, signal: AbortSignal | undefined, register: (input: {
    title: string;
    origin: string;
    content: string;
    requestedOrigin?: string;
    statusCode?: number;
    truncated?: true;
    contentKind?: 'html' | 'text';
}) => Promise<{
    id: string;
}>): Promise<GatherOutcome>;
//# sourceMappingURL=gather.d.ts.map