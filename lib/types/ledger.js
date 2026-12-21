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
import { createHash, randomBytes } from 'node:crypto';
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
/** SHA-256 hex of one UTF-8 string. */
export function sha256Of(content) {
    return createHash('sha256').update(content, 'utf8').digest('hex');
}
/** SHA-256 hex of exact bytes (binary source files). */
export function sha256OfBytes(content) {
    return createHash('sha256').update(content).digest('hex');
}
/** A loud ledger failure (audit state must never degrade silently). */
export class LedgerError extends Error {
    /** The machine-routable failure code. */
    code;
    constructor(code, message) {
        super(message);
        this.name = 'LedgerError';
        this.code = code;
    }
}
/**
 * Normalize one index line's provenance. Exactly one marker is exposed.
 * Lines written before provenance was recorded have neither marker; they are
 * honestly treated as unverified (the ledger cannot substantiate their origin).
 * @param record - the index line (or any object carrying the marker).
 * @returns the provenance marker to surface on the read view.
 */
export function provenanceOf(record) {
    return record.originVerified === true ? { originVerified: true } : { originUnverified: true };
}
/** Read one JSONL journal; a corrupt line fails loud with file and line number. */
async function readJournal(file) {
    let text;
    try {
        text = await readFile(file, 'utf8');
    }
    catch (error) {
        // A not-yet-created journal is an empty journal; anything else is loud.
        if (error.code === 'ENOENT')
            return [];
        throw new LedgerError('IO', `cannot read journal ${file}: ${error.message}`);
    }
    const lines = [];
    const rows = text.split('\n');
    for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        if (row.trim() === '')
            continue;
        try {
            lines.push(JSON.parse(row));
        }
        catch {
            throw new LedgerError('JOURNAL_CORRUPT', `corrupt JSONL at ${file}:${index + 1}`);
        }
    }
    return lines;
}
/**
 * The content-addressed evidence ledger. Writes are serialized through an
 * internal promise queue so concurrent tool calls cannot interleave journals.
 */
export class EvidenceLedger {
    /** Absolute ledger root directory. */
    root;
    /** Write serialization chain (never rejects — each link absorbs the previous error). */
    queue = Promise.resolve();
    /**
     * @param root - absolute ledger root directory.
     */
    constructor(root) {
        this.root = root;
    }
    get objectsDir() {
        return path.join(this.root, 'objects');
    }
    get blobsDir() {
        return path.join(this.root, 'blobs');
    }
    get indexFile() {
        return path.join(this.root, 'index.jsonl');
    }
    get claimsFile() {
        return path.join(this.root, 'claims.jsonl');
    }
    get verdictsFile() {
        return path.join(this.root, 'verdicts.jsonl');
    }
    get disproofsFile() {
        return path.join(this.root, 'disproofs.jsonl');
    }
    /** Run `work` after all previously queued writes settle. */
    enqueue(work) {
        const run = this.queue.then(work);
        this.queue = run.then(() => undefined, () => undefined);
        return run;
    }
    /** Ensure the directory layout exists. */
    async ensureLayout() {
        await mkdir(this.objectsDir, { recursive: true });
        await mkdir(this.blobsDir, { recursive: true });
    }
    /** Write one snapshot object atomically (tmp + rename); no-op when present. */
    async writeObject(hash, content) {
        const target = path.join(this.objectsDir, hash);
        try {
            await readFile(target);
            return; // object exists — content-addressed storage is immutable
        }
        catch (error) {
            if (error.code !== 'ENOENT') {
                throw new LedgerError('IO', `cannot stat object ${hash}: ${error.message}`);
            }
        }
        const temporary = path.join(this.objectsDir, `.${hash}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`);
        await writeFile(temporary, content, 'utf8');
        try {
            await rename(temporary, target);
        }
        catch (error) {
            // A concurrent writer may have won the rename; the object is identical
            // either way (same hash ⇒ same content), so only non-exists errors matter.
            try {
                await readFile(target);
            }
            catch {
                throw new LedgerError('IO', `cannot commit object ${hash}: ${error.message}`);
            }
        }
    }
    /**
     * Register one evidence snapshot. Same content dedupes to the stored object;
     * a caller-chosen id that already exists with DIFFERENT content is refused
     * loudly (history is never rewritten).
     * @param input - id (optional), title, origin, content, capturedAt.
     * @returns the record plus whether this call created it.
     */
    async putEvidence(input) {
        return this.enqueue(async () => {
            await this.ensureLayout();
            const hash = sha256Of(input.content);
            const id = input.id ?? `ev-${hash.slice(0, 12)}`;
            const index = await readJournal(this.indexFile);
            const existing = index.find(line => line.id === id);
            if (existing !== undefined) {
                if (existing.hash !== hash) {
                    throw new LedgerError('ID_CONFLICT', `evidence id "${id}" is already registered with different content (indexed ${existing.hash}, new ${hash}); choose a new id — snapshots are immutable`);
                }
                return { record: existing, created: false };
            }
            await this.writeObject(hash, input.content);
            const record = {
                id,
                hash,
                title: input.title,
                origin: input.origin,
                capturedAt: input.capturedAt,
                bytes: Buffer.byteLength(input.content, 'utf8'),
                ...(input.originVerified === true ? { originVerified: true } : { originUnverified: true }),
                ...(input.requestedOrigin === undefined ? {} : { requestedOrigin: input.requestedOrigin }),
                ...(input.originStatus === undefined ? {} : { originStatus: input.originStatus }),
                ...(input.originTruncated === true ? { originTruncated: true } : {}),
                ...(input.originContentKind === undefined ? {} : { originContentKind: input.originContentKind }),
                ...(input.sessionRefVerified === true ? { sessionRefVerified: true } : {}),
                ...(input.sessionProjectionVersion === undefined ? {} : { sessionProjectionVersion: input.sessionProjectionVersion }),
                ...(input.sourceFile === undefined ? {} : { sourceFile: input.sourceFile }),
                ...(input.journal === undefined ? {} : { journal: input.journal }),
                ...(input.year === undefined ? {} : { year: input.year }),
                ...(input.sessionRef === undefined ? {} : { sessionRef: input.sessionRef }),
            };
            await appendFile(this.indexFile, `${JSON.stringify(record)}\n`, 'utf8');
            return { record, created: true };
        });
    }
    /**
     * Store exact binary source bytes in the content-addressed `blobs/` area.
     * Existing bytes are verified rather than repaired; a tampered existing blob
     * fails loud. The operation is serialized with the ledger write queue.
     * @param content - original file bytes.
     * @returns the SHA-256 content address.
     */
    async putBlob(content) {
        return this.enqueue(async () => {
            await this.ensureLayout();
            const hash = sha256OfBytes(content);
            const target = path.join(this.blobsDir, hash);
            try {
                const existing = await readFile(target);
                if (sha256OfBytes(existing) !== hash) {
                    throw new LedgerError('JOURNAL_CORRUPT', `source blob ${hash} on disk does not match its content address`);
                }
                return hash;
            }
            catch (error) {
                if (error instanceof LedgerError)
                    throw error;
                if (error.code !== 'ENOENT') {
                    throw new LedgerError('IO', `cannot stat source blob ${hash}: ${error.message}`);
                }
            }
            const temporary = path.join(this.blobsDir, `.${hash}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`);
            await writeFile(temporary, content);
            try {
                await rename(temporary, target);
            }
            catch (error) {
                try {
                    const existing = await readFile(target);
                    if (sha256OfBytes(existing) === hash)
                        return hash;
                }
                catch {
                    // fall through to the loud failure below
                }
                throw new LedgerError('IO', `cannot commit source blob ${hash}: ${error.message}`);
            }
            return hash;
        });
    }
    /**
     * Read and re-hash one source blob by content address.
     * @param hash - 64-char lowercase SHA-256.
     * @returns byte count plus integrity state, or undefined when unknown.
     */
    async readBlob(hash) {
        if (!/^[0-9a-f]{64}$/u.test(hash)) {
            throw new LedgerError('JOURNAL_CORRUPT', `source blob hash ${JSON.stringify(hash)} is not 64 lowercase hex characters; refusing to read outside blobs/`);
        }
        let content;
        try {
            content = await readFile(path.join(this.blobsDir, hash));
        }
        catch (error) {
            if (error.code === 'ENOENT')
                return { bytes: 0, integrity: 'missing' };
            throw new LedgerError('IO', `cannot read source blob ${hash}: ${error.message}`);
        }
        return { bytes: content.byteLength, integrity: sha256OfBytes(content) === hash ? 'ok' : 'tampered' };
    }
    /**
     * Register claims (id → text, evidenceIds). Re-registering a claim id with
     * a different text or different bindings is refused loudly.
     * @param claims - the registrations to append.
     * @param registeredAt - ISO-8601 registration time.
     * @returns the durable claim lines (existing lines for idempotent repeats).
     */
    async registerClaims(claims, registeredAt) {
        return this.enqueue(async () => {
            await this.ensureLayout();
            const journal = await readJournal(this.claimsFile);
            const out = [];
            for (const claim of claims) {
                const existing = journal.find(line => line.id === claim.id);
                if (existing !== undefined) {
                    const same = existing.text === claim.text
                        && JSON.stringify(existing.evidenceIds) === JSON.stringify(claim.evidenceIds)
                        && existing.dataset === claim.dataset
                        && JSON.stringify(existing.citations ?? null) === JSON.stringify(claim.citations ?? null)
                        && JSON.stringify(existing.structure ?? null) === JSON.stringify(claim.structure ?? null);
                    if (!same) {
                        throw new LedgerError('ID_CONFLICT', `claim id "${claim.id}" is already registered with different text or bindings; choose a new claim id — registrations are immutable`);
                    }
                    out.push(existing);
                    continue;
                }
                const line = { ...claim, registeredAt };
                await appendFile(this.claimsFile, `${JSON.stringify(line)}\n`, 'utf8');
                journal.push(line);
                out.push(line);
            }
            return out;
        });
    }
    /**
     * Append one verdict (latest per claim wins on read).
     * @param verdict - claimId, status, optional note.
     * @param at - ISO-8601 write time.
     */
    async recordVerdict(verdict, at) {
        await this.enqueue(async () => {
            await this.ensureLayout();
            const line = { ...verdict, at };
            await appendFile(this.verdictsFile, `${JSON.stringify(line)}\n`, 'utf8');
        });
    }
    /**
     * Read the evidence index.
     * @returns every registration in append order.
     */
    async listEvidence() {
        return readJournal(this.indexFile);
    }
    /**
     * Read one evidence registration.
     * @param id - the ledger id.
     * @returns the record, or undefined when unknown.
     */
    async getEvidence(id) {
        const index = await this.listEvidence();
        return index.find(line => line.id === id);
    }
    /**
     * Read every claim registration.
     * @returns every claim in append order.
     */
    async listClaims() {
        return readJournal(this.claimsFile);
    }
    /**
     * Read one claim registration.
     * @param id - the claim id.
     * @returns the claim line, or undefined when unknown.
     */
    async getClaim(id) {
        const claims = await this.listClaims();
        return claims.find(line => line.id === id);
    }
    /**
     * Fold the verdict journal to the latest verdict per claim.
     * @returns claimId → latest stored verdict.
     */
    async latestVerdicts() {
        const journal = await readJournal(this.verdictsFile);
        const latest = new Map();
        for (const line of journal)
            latest.set(line.claimId, line);
        return latest;
    }
    /**
     * Append one negative-knowledge (disproven) record, keyed by claim content
     * hash so the same text cannot be re-reported under a different claim id.
     * @param disproof - claimHash, claimId, text, evidenceHashes, note.
     * @param at - ISO-8601 write time.
     */
    async recordDisproof(disproof, at) {
        await this.enqueue(async () => {
            await this.ensureLayout();
            const line = { ...disproof, at };
            await appendFile(this.disproofsFile, `${JSON.stringify(line)}\n`, 'utf8');
        });
    }
    /**
     * Fold the disproof journal to the latest disproof per claim content hash.
     * @returns claimHash → latest stored disproof.
     */
    async latestDisproofs() {
        const journal = await readJournal(this.disproofsFile);
        const latest = new Map();
        for (const line of journal)
            latest.set(line.claimHash, line);
        return latest;
    }
    /**
     * Read one snapshot and recompute its hash — the tamper-detection path.
     * @param id - the ledger id.
     * @returns content plus integrity (`ok` | `tampered` | `missing`), or
     *   undefined when the id is unknown.
     */
    async readContent(id) {
        const record = await this.getEvidence(id);
        if (record === undefined)
            return undefined;
        // `index.jsonl` is writable input: never let a tampered hash address a path
        // outside `objects/` (e.g. `../../etc/passwd`). Fail closed with the
        // offending id/value instead of reading an arbitrary file.
        if (!/^[0-9a-f]{64}$/u.test(record.hash)) {
            throw new LedgerError('JOURNAL_CORRUPT', `evidence "${id}" has an invalid content hash ${JSON.stringify(record.hash)} in index.jsonl (expected 64 lowercase hex characters); refusing to read outside objects/`);
        }
        let content;
        try {
            content = await readFile(path.join(this.objectsDir, record.hash), 'utf8');
        }
        catch (error) {
            // A deleted object degrades to the `missing` integrity state, never an
            // unhandled failure; anything else is loud.
            if (error.code === 'ENOENT')
                return { content: '', integrity: 'missing' };
            throw new LedgerError('IO', `cannot read object ${record.hash}: ${error.message}`);
        }
        return { content, integrity: sha256Of(content) === record.hash ? 'ok' : 'tampered' };
    }
}
//# sourceMappingURL=ledger.js.map