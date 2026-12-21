/**
 * Host-side one-shot advisory model call. Uses the optional `ctx.llm` service
 * with no Agent and no tools; the returned text is untrusted advisory data.
 * @module dsh-research-report/advisory-model
 */
import type { Context } from '@deepseek-ai/cordis';
import type { Session } from '@deepseek-ai/dsh-session';
/** Captured provider/model route for one advisory call. */
export interface AdvisoryRoute {
    provider: string;
    model: string;
}
/**
 * Capture the current model route for an advisory call without falling back to
 * a global default. The last request header wins; the Agent's selected model
 * is a fallback for a session that has not sent a request yet.
 * @param ctx - plugin context.
 * @param session - receiving session.
 * @returns the route, or undefined when no route can be captured.
 */
export declare function resolveAdvisoryRoute(ctx: Context, session: Session): AdvisoryRoute | undefined;
/**
 * Execute one one-shot advisory call and collect its text. A stream without a
 * terminal finish chunk is rejected instead of accepting a truncated response.
 * @param ctx - plugin context.
 * @param route - captured provider/model route.
 * @param prompt - bounded user prompt.
 * @param options - token cap, session id, and cancellation.
 * @returns the text plus the terminal finish kind.
 */
export declare function runAdvisoryCall(ctx: Context, route: AdvisoryRoute, prompt: string, options: {
    maxOutputTokens: number;
    sessionId?: string;
    signal: AbortSignal;
}): Promise<{
    text: string;
    finishKind: string;
}>;
//# sourceMappingURL=advisory-model.d.ts.map