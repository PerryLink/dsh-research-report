/**
 * Deterministic text projection for session-anchored evidence. The projection
 * is intentionally versioned and independent of DSH's search index so a sealed
 * snapshot can be re-created byte-for-byte from the same event range.
 * @module dsh-research-report/session-evidence
 */
import type { SessionEvent } from '@deepseek-ai/dsh-session';
/** Version tag stored alongside every projected session snapshot. */
export declare const SESSION_PROJECTION_VERSION = "dsh-research-report/session-text@v1";
/**
 * Project a contiguous event range as deterministic evidence text. Only the
 * event type and its semantic text are emitted; sequence numbers and raw JSON
 * envelopes are deliberately excluded so claims cannot accidentally match
 * structural metadata and quotes are not escaped.
 * @param events - selected session events in log order.
 * @returns the projection text; empty when no event carries semantic text.
 */
export declare function projectSessionEvents(events: readonly SessionEvent[]): string;
//# sourceMappingURL=session-evidence.d.ts.map