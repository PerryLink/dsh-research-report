/**
 * Optional structured claim annotations and their deterministic checks.
 * Structured claims are additive: the frozen text claim remains authoritative
 * for byte-level citations, and a structure fails closed unless its required
 * literals are present in the claim text and the bound evidence.
 * @module dsh-research-report/structured-claims
 */
import type { ClaimStructure, VerdictStatus } from './service.js';
import type { ByteCheckOutcome } from './verify.js';
/**
 * Validate one declared structure, failing loud on unknown kinds, empty
 * strings, non-finite numbers, malformed ranges, or invalid derived operators.
 * @param value - untrusted structure from a request or tool argument.
 * @throws when the structure is malformed.
 */
export declare function validateClaimStructure(value: unknown): asserts value is ClaimStructure;
/**
 * Verify one structured annotation. Presence-only checks return `unverified`
 * when required literals are absent; a derived value that disagrees with its
 * operator and operands returns `contradicted`.
 * @param structure - validated structure.
 * @param claimText - the claim's own text.
 * @param evidenceContents - bound snapshot contents.
 * @returns status + note.
 */
export declare function verifyClaimStructure(structure: ClaimStructure, claimText: string, evidenceContents: readonly string[]): {
    status: VerdictStatus;
    note: string;
};
/**
 * Combine the byte-level outcome with a structured check. A verified structure
 * may satisfy the "no checkable citation" case (a relation claim has no number
 * or quoted span), while a failing structure can only lower the outcome.
 * @param byte - the byte-level outcome.
 * @param structured - the structured check outcome.
 * @returns the combined outcome.
 */
export declare function combineStructureOutcome(byte: ByteCheckOutcome, structured: {
    status: VerdictStatus;
    note: string;
}): ByteCheckOutcome;
//# sourceMappingURL=structured-claims.d.ts.map