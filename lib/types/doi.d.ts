/**
 * Deterministic DOI syntax validation — zero network. A DOI origin is
 * recognized (bare `10.…`, a `doi:` URN, or a `doi.org` / `dx.doi.org` URL),
 * normalized to its canonical `10.xxxx/xxxx` form, and checked against the
 * DOI Handbook structure: a 4–9 digit registrant code after `10.`, a `/`, and
 * a non-empty suffix drawn from the DOI character set `[A-Za-z0-9._;()/-]`.
 *
 * Three deterministic constraints (the task's contract):
 * 1. `10.xxxx/xxxx` structure regex;
 * 2. a prefix whitelist of recognized DOI resolver prefixes;
 * 3. a DOI character-set constraint.
 *
 * @module dsh-research-report/doi
 */
/** Whether `origin` is a DOI: a bare `10.…` or a recognized DOI resolver prefix. */
export declare function isDoiOrigin(origin: string): boolean;
/**
 * Extract the canonical `10.xxxx/xxxx` DOI from an origin string, stripping
 * any recognized resolver prefix.
 * @param origin - the origin string.
 * @returns the canonical DOI, or undefined when the origin is not a DOI.
 */
export declare function normalizeDoi(origin: string): string | undefined;
/** The outcome of {@link validateDoi}. */
export type DoiValidation = {
    valid: true;
    doi: string;
} | {
    valid: false;
    reason: string;
};
/**
 * Deterministically validate one DOI origin (no network). A valid DOI returns
 * its canonical form; an invalid one returns the concrete reason.
 * @param origin - the origin string.
 * @returns the validation outcome.
 */
export declare function validateDoi(origin: string): DoiValidation;
//# sourceMappingURL=doi.d.ts.map