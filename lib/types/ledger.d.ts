/**
 * The evidence ledger: a content-addressed snapshot store with JSONL journals.
 *
 * Layout under the configured `ledgerRoot`:
 * - `objects/<sha256>` — one immutable snapshot per content hash (same content
 *   is stored exactly once; an "update" is a new object, history is never
 *   rewritten).
 * - `blobs/<sha256>` — immutable original source-file bytes (binary CAS),
 *   preserved alongside the text projection that claims verify.
 * - `index.jsonl` — evidence registrations: id → hash, origin, capturedAt,
 *   title, bytes. Append-only.
 * - `claims.jsonl` — claim registrations: id → text, evidenceIds, optional
 *   dataset bridge fields. Append-only.
 * - `verdicts.jsonl` — verification verdicts; the latest line per claim wins.
 *
 * Tamper detection is the point of the design: every content read recomputes
 * the SHA-256 of the object file and compares it against the indexed hash —
 * a mismatch surfaces as `tampered`, a deleted object as `missing`.
 *
 * This module is pure Node (zero DSH imports) so it stays testable in
 * isolation; policy (size caps, fetch) lives in the provider.
 *
 * @module dsh-research-report/ledger
 */
import type { ClaimStructure, SourceFileMetadata } from './service.js';
/** SHA-256 hex of one UTF-8 string. */
export declare function sha256Of(content: string): string;
/** SHA-256 hex of exact bytes (binary source files). */
export declare function sha256OfBytes(content: Uint8Array): string;
/** Error codes the ledger reports. */
export type LedgerErrorCode = 'ID_CONFLICT' | 'JOURNAL_CORRUPT' | 'IO';
/** A loud ledger failure (audit state must never degrade silently). */
export declare class LedgerError extends Error {
    /** The machine-routable failure code. */
    readonly code: LedgerErrorCode;
    constructor(code: LedgerErrorCode, message: string);
}
/** One line of `index.jsonl` — the durable evidence record. */
export interface LedgerIndexLine {
    id: string;
    hash: string;
    title: string;
    origin: string;
    capturedAt: string;
    bytes: number;
    journal?: string;
    year?: string;
    /** Session-event anchor, when the evidence is anchored to a session log range. */
    sessionRef?: {
        sessionId: string;
        eventRange: {
            start: number;
            end: number;
        };
    };
    /** True when the provider captured the bytes from `origin` (fetch/read). */
    originVerified?: true;
    /** True when the caller supplied the bytes inline (origin asserted, not verified). */
    originUnverified?: true;
    /** The originally requested URL when a redirect changed the final origin. */
    requestedOrigin?: string;
    /** HTTP status code of a captured web response. */
    originStatus?: number;
    /** True when the capture provider capped the response body. */
    originTruncated?: true;
    /** Decoded body kind of a captured web response. */
    originContentKind?: 'html' | 'text';
    /** True when the sessionRef was resolved through ctx.sessionQuery and checked. */
    sessionRefVerified?: true;
    /** Deterministic projection version used for a verified sessionRef. */
    sessionProjectionVersion?: string;
    sourceFile?: SourceFileMetadata;
}
/**
 * Normalize one index line's provenance. Exactly one marker is exposed.
 * Lines written before provenance was recorded have neither marker; they are
 * honestly treated as unverified (the ledger cannot substantiate their origin).
 * @param record - the index line (or any object carrying the marker).
 * @returns the provenance marker to surface on the read view.
 */
export declare function provenanceOf(record: Pick<LedgerIndexLine, 'originVerified'>): {
    originVerified?: true;
    originUnverified?: true;
};
/** One line of `claims.jsonl` — the durable claim registration. */
export interface LedgerClaimLine {
    id: string;
    text: string;
    evidenceIds: string[];
    dataset?: string;
    citations?: Array<{
        id: string;
        path: string;
        value: number | string;
        tolerance?: number;
    }>;
    structure?: ClaimStructure;
    registeredAt: string;
}
/** One line of `verdicts.jsonl` — the durable verdict record. */
export interface LedgerVerdictLine {
    claimId: string;
    status: 'verified' | 'unverified' | 'contradicted' | 'insufficient' | 'disproven';
    note?: string;
    /** True when a bound evidence snapshot was caller-supplied (origin unverified). */
    originUnverified?: true;
    /** Bound evidence ids whose origin is unverified. */
    originUnverifiedEvidenceIds?: string[];
    at: string;
}
/** One line of `disproofs.jsonl` — the negative-knowledge (disproven) record. */
export interface LedgerDisproofLine {
    /** SHA-256 of the claim text (content address, independent of the claim id). */
    claimHash: string;
    /** The claim id that carried the disproof. */
    claimId: string;
    /** The falsified claim text. */
    text: string;
    /** SHA-256 object addresses of the evidence that falsified the claim (sorted). */
    evidenceHashes: string[];
    /** ISO-8601 record time. */
    at: string;
    /** The disproof reason (from the verdict note). */
    note: string;
}
/** Outcome of one {@link EvidenceLedger.putEvidence}. */
export interface PutOutcome {
    /** The durable record (the existing one when deduplicated). */
    record: LedgerIndexLine;
    /** True when this call appended a new registration. */
    created: boolean;
}
/**
 * The content-addressed evidence ledger. Writes are serialized through an
 * internal promise queue so concurrent tool calls cannot interleave journals.
 */
export declare class EvidenceLedger {
    /** Absolute ledger root directory. */
    readonly root: string;
    /** Write serialization chain (never rejects — each link absorbs the previous error). */
    private queue;
    /**
     * @param root - absolute ledger root directory.
     */
    constructor(root: string);
    private get objectsDir();
    private get blobsDir();
    private get indexFile();
    private get claimsFile();
    private get verdictsFile();
    private get disproofsFile();
    /** Run `work` after all previously queued writes settle. */
    private enqueue;
    /** Ensure the directory layout exists. */
    private ensureLayout;
    /** Write one snapshot object atomically (tmp + rename); no-op when present. */
    private writeObject;
    /**
     * Register one evidence snapshot. Same content dedupes to the stored object;
     * a caller-chosen id that already exists with DIFFERENT content is refused
     * loudly (history is never rewritten).
     * @param input - id (optional), title, origin, content, capturedAt.
     * @returns the record plus whether this call created it.
     */
    putEvidence(input: {
        id?: string;
        title: string;
        origin: string;
        content: string;
        capturedAt: string;
        journal?: string;
        year?: string;
        sessionRef?: {
            sessionId: string;
            eventRange: {
                start: number;
                end: number;
            };
        };
        /** True when the provider captured the content from `origin` (fetch/read). */
        originVerified?: boolean;
        requestedOrigin?: string;
        originStatus?: number;
        originTruncated?: boolean;
        originContentKind?: 'html' | 'text';
        sessionRefVerified?: boolean;
        sessionProjectionVersion?: string;
        sourceFile?: SourceFileMetadata;
    }): Promise<PutOutcome>;
    /**
     * Store exact binary source bytes in the content-addressed `blobs/` area.
     * Existing bytes are verified rather than repaired; a tampered existing blob
     * fails loud. The operation is serialized with the ledger write queue.
     * @param content - original file bytes.
     * @returns the SHA-256 content address.
     */
    putBlob(content: Uint8Array): Promise<string>;
    /**
     * Read and re-hash one source blob by content address.
     * @param hash - 64-char lowercase SHA-256.
     * @returns byte count plus integrity state, or undefined when unknown.
     */
    readBlob(hash: string): Promise<{
        bytes: number;
        integrity: 'ok' | 'tampered' | 'missing';
    } | undefined>;
    /**
     * Register claims (id → text, evidenceIds). Re-registering a claim id with
     * a different text or different bindings is refused loudly.
     * @param claims - the registrations to append.
     * @param registeredAt - ISO-8601 registration time.
     * @returns the durable claim lines (existing lines for idempotent repeats).
     */
    registerClaims(claims: Array<Omit<LedgerClaimLine, 'registeredAt'>>, registeredAt: string): Promise<LedgerClaimLine[]>;
    /**
     * Append one verdict (latest per claim wins on read).
     * @param verdict - claimId, status, optional note.
     * @param at - ISO-8601 write time.
     */
    recordVerdict(verdict: Omit<LedgerVerdictLine, 'at'>, at: string): Promise<void>;
    /**
     * Read the evidence index.
     * @returns every registration in append order.
     */
    listEvidence(): Promise<LedgerIndexLine[]>;
    /**
     * Read one evidence registration.
     * @param id - the ledger id.
     * @returns the record, or undefined when unknown.
     */
    getEvidence(id: string): Promise<LedgerIndexLine | undefined>;
    /**
     * Read every claim registration.
     * @returns every claim in append order.
     */
    listClaims(): Promise<LedgerClaimLine[]>;
    /**
     * Read one claim registration.
     * @param id - the claim id.
     * @returns the claim line, or undefined when unknown.
     */
    getClaim(id: string): Promise<LedgerClaimLine | undefined>;
    /**
     * Fold the verdict journal to the latest verdict per claim.
     * @returns claimId → latest stored verdict.
     */
    latestVerdicts(): Promise<Map<string, LedgerVerdictLine>>;
    /**
     * Append one negative-knowledge (disproven) record, keyed by claim content
     * hash so the same text cannot be re-reported under a different claim id.
     * @param disproof - claimHash, claimId, text, evidenceHashes, note.
     * @param at - ISO-8601 write time.
     */
    recordDisproof(disproof: Omit<LedgerDisproofLine, 'at'>, at: string): Promise<void>;
    /**
     * Fold the disproof journal to the latest disproof per claim content hash.
     * @returns claimHash → latest stored disproof.
     */
    latestDisproofs(): Promise<Map<string, LedgerDisproofLine>>;
    /**
     * Read one snapshot and recompute its hash — the tamper-detection path.
     * @param id - the ledger id.
     * @returns content plus integrity (`ok` | `tampered` | `missing`), or
     *   undefined when the id is unknown.
     */
    readContent(id: string): Promise<{
        content: string;
        integrity: 'ok' | 'tampered' | 'missing';
    } | undefined>;
}
//# sourceMappingURL=ledger.d.ts.map