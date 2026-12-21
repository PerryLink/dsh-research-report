import path from "node:path";
import { appendFile, mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, verify } from "node:crypto";
//#region src/ledger.ts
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
/** SHA-256 hex of one UTF-8 string. */
function sha256Of(content) {
	return createHash("sha256").update(content, "utf8").digest("hex");
}
/** SHA-256 hex of exact bytes (binary source files). */
function sha256OfBytes(content) {
	return createHash("sha256").update(content).digest("hex");
}
/** A loud ledger failure (audit state must never degrade silently). */
var LedgerError = class extends Error {
	/** The machine-routable failure code. */
	code;
	constructor(code, message) {
		super(message);
		this.name = "LedgerError";
		this.code = code;
	}
};
/**
* Normalize one index line's provenance. Exactly one marker is exposed.
* Lines written before provenance was recorded have neither marker; they are
* honestly treated as unverified (the ledger cannot substantiate their origin).
* @param record - the index line (or any object carrying the marker).
* @returns the provenance marker to surface on the read view.
*/
function provenanceOf(record) {
	return record.originVerified === true ? { originVerified: true } : { originUnverified: true };
}
/** Read one JSONL journal; a corrupt line fails loud with file and line number. */
async function readJournal(file) {
	let text;
	try {
		text = await readFile(file, "utf8");
	} catch (error) {
		if (error.code === "ENOENT") return [];
		throw new LedgerError("IO", `cannot read journal ${file}: ${error.message}`);
	}
	const lines = [];
	const rows = text.split("\n");
	for (let index = 0; index < rows.length; index++) {
		const row = rows[index];
		if (row.trim() === "") continue;
		try {
			lines.push(JSON.parse(row));
		} catch {
			throw new LedgerError("JOURNAL_CORRUPT", `corrupt JSONL at ${file}:${index + 1}`);
		}
	}
	return lines;
}
/**
* The content-addressed evidence ledger. Writes are serialized through an
* internal promise queue so concurrent tool calls cannot interleave journals.
*/
var EvidenceLedger = class {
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
		return path.join(this.root, "objects");
	}
	get blobsDir() {
		return path.join(this.root, "blobs");
	}
	get indexFile() {
		return path.join(this.root, "index.jsonl");
	}
	get claimsFile() {
		return path.join(this.root, "claims.jsonl");
	}
	get verdictsFile() {
		return path.join(this.root, "verdicts.jsonl");
	}
	get disproofsFile() {
		return path.join(this.root, "disproofs.jsonl");
	}
	/** Run `work` after all previously queued writes settle. */
	enqueue(work) {
		const run = this.queue.then(work);
		this.queue = run.then(() => void 0, () => void 0);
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
			return;
		} catch (error) {
			if (error.code !== "ENOENT") throw new LedgerError("IO", `cannot stat object ${hash}: ${error.message}`);
		}
		const temporary = path.join(this.objectsDir, `.${hash}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`);
		await writeFile(temporary, content, "utf8");
		try {
			await rename(temporary, target);
		} catch (error) {
			try {
				await readFile(target);
			} catch {
				throw new LedgerError("IO", `cannot commit object ${hash}: ${error.message}`);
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
			const existing = (await readJournal(this.indexFile)).find((line) => line.id === id);
			if (existing !== void 0) {
				if (existing.hash !== hash) throw new LedgerError("ID_CONFLICT", `evidence id "${id}" is already registered with different content (indexed ${existing.hash}, new ${hash}); choose a new id — snapshots are immutable`);
				return {
					record: existing,
					created: false
				};
			}
			await this.writeObject(hash, input.content);
			const record = {
				id,
				hash,
				title: input.title,
				origin: input.origin,
				capturedAt: input.capturedAt,
				bytes: Buffer.byteLength(input.content, "utf8"),
				...input.originVerified === true ? { originVerified: true } : { originUnverified: true },
				...input.requestedOrigin === void 0 ? {} : { requestedOrigin: input.requestedOrigin },
				...input.originStatus === void 0 ? {} : { originStatus: input.originStatus },
				...input.originTruncated === true ? { originTruncated: true } : {},
				...input.originContentKind === void 0 ? {} : { originContentKind: input.originContentKind },
				...input.sessionRefVerified === true ? { sessionRefVerified: true } : {},
				...input.sessionProjectionVersion === void 0 ? {} : { sessionProjectionVersion: input.sessionProjectionVersion },
				...input.sourceFile === void 0 ? {} : { sourceFile: input.sourceFile },
				...input.journal === void 0 ? {} : { journal: input.journal },
				...input.year === void 0 ? {} : { year: input.year },
				...input.sessionRef === void 0 ? {} : { sessionRef: input.sessionRef }
			};
			await appendFile(this.indexFile, `${JSON.stringify(record)}\n`, "utf8");
			return {
				record,
				created: true
			};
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
				if (sha256OfBytes(await readFile(target)) !== hash) throw new LedgerError("JOURNAL_CORRUPT", `source blob ${hash} on disk does not match its content address`);
				return hash;
			} catch (error) {
				if (error instanceof LedgerError) throw error;
				if (error.code !== "ENOENT") throw new LedgerError("IO", `cannot stat source blob ${hash}: ${error.message}`);
			}
			const temporary = path.join(this.blobsDir, `.${hash}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`);
			await writeFile(temporary, content);
			try {
				await rename(temporary, target);
			} catch (error) {
				try {
					if (sha256OfBytes(await readFile(target)) === hash) return hash;
				} catch {}
				throw new LedgerError("IO", `cannot commit source blob ${hash}: ${error.message}`);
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
		if (!/^[0-9a-f]{64}$/u.test(hash)) throw new LedgerError("JOURNAL_CORRUPT", `source blob hash ${JSON.stringify(hash)} is not 64 lowercase hex characters; refusing to read outside blobs/`);
		let content;
		try {
			content = await readFile(path.join(this.blobsDir, hash));
		} catch (error) {
			if (error.code === "ENOENT") return {
				bytes: 0,
				integrity: "missing"
			};
			throw new LedgerError("IO", `cannot read source blob ${hash}: ${error.message}`);
		}
		return {
			bytes: content.byteLength,
			integrity: sha256OfBytes(content) === hash ? "ok" : "tampered"
		};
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
				const existing = journal.find((line) => line.id === claim.id);
				if (existing !== void 0) {
					if (!(existing.text === claim.text && JSON.stringify(existing.evidenceIds) === JSON.stringify(claim.evidenceIds) && existing.dataset === claim.dataset && JSON.stringify(existing.citations ?? null) === JSON.stringify(claim.citations ?? null) && JSON.stringify(existing.structure ?? null) === JSON.stringify(claim.structure ?? null))) throw new LedgerError("ID_CONFLICT", `claim id "${claim.id}" is already registered with different text or bindings; choose a new claim id — registrations are immutable`);
					out.push(existing);
					continue;
				}
				const line = {
					...claim,
					registeredAt
				};
				await appendFile(this.claimsFile, `${JSON.stringify(line)}\n`, "utf8");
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
			const line = {
				...verdict,
				at
			};
			await appendFile(this.verdictsFile, `${JSON.stringify(line)}\n`, "utf8");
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
		return (await this.listEvidence()).find((line) => line.id === id);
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
		return (await this.listClaims()).find((line) => line.id === id);
	}
	/**
	* Fold the verdict journal to the latest verdict per claim.
	* @returns claimId → latest stored verdict.
	*/
	async latestVerdicts() {
		const journal = await readJournal(this.verdictsFile);
		const latest = /* @__PURE__ */ new Map();
		for (const line of journal) latest.set(line.claimId, line);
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
			const line = {
				...disproof,
				at
			};
			await appendFile(this.disproofsFile, `${JSON.stringify(line)}\n`, "utf8");
		});
	}
	/**
	* Fold the disproof journal to the latest disproof per claim content hash.
	* @returns claimHash → latest stored disproof.
	*/
	async latestDisproofs() {
		const journal = await readJournal(this.disproofsFile);
		const latest = /* @__PURE__ */ new Map();
		for (const line of journal) latest.set(line.claimHash, line);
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
		if (record === void 0) return void 0;
		if (!/^[0-9a-f]{64}$/u.test(record.hash)) throw new LedgerError("JOURNAL_CORRUPT", `evidence "${id}" has an invalid content hash ${JSON.stringify(record.hash)} in index.jsonl (expected 64 lowercase hex characters); refusing to read outside objects/`);
		let content;
		try {
			content = await readFile(path.join(this.objectsDir, record.hash), "utf8");
		} catch (error) {
			if (error.code === "ENOENT") return {
				content: "",
				integrity: "missing"
			};
			throw new LedgerError("IO", `cannot read object ${record.hash}: ${error.message}`);
		}
		return {
			content,
			integrity: sha256Of(content) === record.hash ? "ok" : "tampered"
		};
	}
};
//#endregion
//#region src/verify.ts
/** Number literal: optional sign, grouped digits, decimals, trailing %. */
const NUMBER_PATTERN = /-?\d[\d,]*(?:\.\d+)?%?/gu;
/** Quoted spans: ASCII double quotes, CJK corner brackets, full-width quotes. */
const QUOTE_PATTERNS = [
	/"([^"\n]{4,200})"/gu,
	/「([^」\n]{2,200})」/gu,
	/“([^“”\n]{4,200})”/gu
];
/** The tail run of label characters (letters / CJK) ending a context window. */
const LABEL_PATTERN = /[\p{L}\p{N}_（）()%$-]{2,24}$/u;
/**
* Latin words that are grammatical glue rather than a numeric label. Treating
* them as labels makes English prose ("the trial was 120 patients") compare
* every other "was <number>" in the snapshot and falsely disprove the claim.
*/
const WEAK_LATIN_LABELS = /* @__PURE__ */ new Set([
	"a",
	"an",
	"the",
	"and",
	"or",
	"but",
	"of",
	"to",
	"in",
	"on",
	"at",
	"for",
	"with",
	"by",
	"from",
	"as",
	"is",
	"are",
	"was",
	"were",
	"be",
	"been",
	"being",
	"has",
	"have",
	"had",
	"do",
	"does",
	"did",
	"will",
	"would",
	"can",
	"could",
	"may",
	"might",
	"must",
	"should",
	"this",
	"that",
	"these",
	"those",
	"it",
	"its",
	"they",
	"their",
	"we",
	"our",
	"also",
	"about",
	"than",
	"more",
	"less",
	"over",
	"under",
	"total",
	"reported",
	"reports",
	"showed",
	"shows",
	"indicated",
	"indicates",
	"reached",
	"reaches",
	"equals",
	"equal",
	"approximately",
	"nearly",
	"around",
	"only",
	"just",
	"some",
	"any",
	"all"
]);
/**
* Extract the trailing context label of a number citation: up to 24 characters
* before the number, trimmed to its trailing label run. Too-short labels are
* dropped (a weak label would false-positive the contradiction check).
* @param text - the full claim text.
* @param index - offset of the number in the text.
* @returns the label, or undefined when there is no usable one.
*/
function contextLabelOf(text, index) {
	const window = text.slice(Math.max(0, index - 24), index).trimEnd();
	const label = LABEL_PATTERN.exec(window)?.[0].trim();
	if (label === void 0 || label.length < 2) return void 0;
	if (/^[A-Za-z]+$/u.test(label) && WEAK_LATIN_LABELS.has(label.toLowerCase())) return void 0;
	return label;
}
/**
* Extract every checkable citation from one claim text: number literals (with
* their left-context labels) and quoted spans.
* @param claimText - the claim to analyze.
* @returns citations in first-seen order (duplicates kept once).
*/
function extractCitations(claimText) {
	const citations = [];
	const seen = /* @__PURE__ */ new Set();
	for (const match of claimText.matchAll(NUMBER_PATTERN)) {
		const text = match[0];
		if (seen.has(`number:${text}`)) continue;
		seen.add(`number:${text}`);
		const context = contextLabelOf(claimText, match.index);
		citations.push(context === void 0 ? {
			kind: "number",
			text
		} : {
			kind: "number",
			text,
			context
		});
	}
	for (const pattern of QUOTE_PATTERNS) for (const match of claimText.matchAll(pattern)) {
		const text = match[1];
		if (seen.has(`quote:${text}`)) continue;
		seen.add(`quote:${text}`);
		citations.push({
			kind: "quote",
			text
		});
	}
	return citations;
}
/** The number token scan window after a context label (bytes of text). */
const CONTEXT_SCAN_WINDOW = 24;
/** Minimum relaxed label length; shorter prefixes are too weak to anchor a value. */
const MIN_RELAXED_LABEL_LENGTH = 3;
/** Normalize a number literal for comparison (drop grouping commas and %). */
function normalizeNumber(text) {
	return text.replace(/[,%]/gu, "");
}
/**
* Candidate label anchors for the contradiction check: the exact left-context
* label first, then progressively shorter prefixes down to three characters.
* Claims often insert a copula between label and value ("毛利率为 42%") while
* the snapshot writes the bare label ("毛利率 17%"), so an exact-label miss
* must not disable the check.
* @param label - the extracted left-context label.
* @returns the exact label followed by its relaxed prefixes.
*/
function labelAnchors(label) {
	const anchors = [label];
	if (!/[\u3400-\u9fff]/u.test(label)) return anchors;
	const chars = [...label];
	for (let length = chars.length - 1; length >= MIN_RELAXED_LABEL_LENGTH; length--) {
		const prefix = chars.slice(0, length).join("");
		if (!anchors.includes(prefix)) anchors.push(prefix);
	}
	return anchors;
}
/** The first number literal found in `text` from `from` (fresh regex — no shared lastIndex). */
function numberAfter(text, from) {
	const window = text.slice(from, from + CONTEXT_SCAN_WINDOW);
	return /-?\d[\d,]*(?:\.\d+)?%?/u.exec(window)?.[0];
}
/**
* Find a label-anchored value that contradicts the citation. The claimed value
* wins as soon as ONE occurrence of the label (exact or relaxed) is followed by
* the claimed number — repeated labels with different years are common, so a
* single matching occurrence is not a contradiction.
* @param haystack - the joined evidence contents.
* @param citation - the number citation (with its optional left-context label).
* @param relaxed - also try shorter label prefixes (only when the claimed
*   number is present somewhere, so absent-value claims keep exact-label
*   semantics).
* @returns the first conflicting anchored value, or undefined.
*/
function anchoredContradiction(haystack, citation, relaxed) {
	if (citation.context === void 0) return void 0;
	const claimed = normalizeNumber(citation.text);
	let anchorFound = false;
	let conflict;
	const anchors = relaxed ? labelAnchors(citation.context) : [citation.context];
	for (const anchor of anchors) {
		const wordBounded = !/[\u3400-\u9fff]/u.test(anchor);
		const isWordChar = (char) => char !== void 0 && /[\p{L}\p{N}_]/u.test(char);
		let searchFrom = 0;
		for (;;) {
			const at = haystack.indexOf(anchor, searchFrom);
			if (at === -1) break;
			if (wordBounded && (isWordChar(haystack[at - 1]) || isWordChar(haystack[at + anchor.length]))) {
				searchFrom = at + 1;
				continue;
			}
			anchorFound = true;
			const found = numberAfter(haystack, at + anchor.length);
			if (found !== void 0) {
				if (normalizeNumber(found) === claimed) return void 0;
				conflict ??= found;
			}
			searchFrom = at + anchor.length;
		}
	}
	return anchorFound ? conflict : void 0;
}
/** Cap how many problem citations one note enumerates. */
const NOTE_LIST_CAP = 5;
/**
* Run the byte-level check of one claim against its bound evidence snapshots.
* @param claimText - the claim text.
* @param evidenceContents - the verbatim snapshot contents of the bound evidence.
* @returns the outcome (never throws).
*/
function verifyClaimText(claimText, evidenceContents) {
	if (evidenceContents.length === 0) return {
		status: "unverified",
		note: "claim binds no evidence snapshot",
		missing: [],
		contradictions: []
	};
	const haystack = evidenceContents.join("\n");
	const citations = extractCitations(claimText);
	if (citations.length === 0) return {
		status: "unverified",
		note: "claim carries no checkable citation (number or quoted span); byte-level verification needs a literal to locate",
		missing: [],
		contradictions: []
	};
	const missing = [];
	const contradictions = [];
	for (const citation of citations) {
		if (citation.kind === "quote") {
			if (!haystack.includes(citation.text)) missing.push(`"${citation.text}"`);
			continue;
		}
		const present = haystack.includes(citation.text);
		const different = anchoredContradiction(haystack, citation, present);
		if (different !== void 0) {
			contradictions.push(`${citation.context}: claim says ${citation.text}, snapshot says ${different}`);
			continue;
		}
		if (present) continue;
		missing.push(citation.text);
	}
	if (contradictions.length > 0) return {
		status: "disproven",
		note: `disproves the claim: ${contradictions.slice(0, NOTE_LIST_CAP).join("; ")}`,
		missing,
		contradictions
	};
	if (missing.length > 0) return {
		status: "insufficient",
		note: `insufficient evidence: citation(s) not found in bound evidence: ${missing.slice(0, NOTE_LIST_CAP).join(", ")}`,
		missing,
		contradictions
	};
	return {
		status: "verified",
		note: `${citations.length} citation(s) located verbatim in the bound snapshot(s)`,
		missing,
		contradictions
	};
}
/**
* Map one bridge result set onto the verdict vocabulary. `mismatch` maps to
* `disproven` (the dataset content explicitly falsifies the citation);
* `not-found`/`unverifiable` map to `unverified`.
* @param result - the dataQuality outcome.
* @returns the mapped status plus a human-readable note.
*/
function mapBridgeResults(result) {
	const mismatch = result.results.filter((entry) => entry.status === "mismatch");
	if (mismatch.length > 0) return {
		status: "disproven",
		note: `dataset cross-check disproves: ${mismatch.slice(0, NOTE_LIST_CAP).map((entry) => `${entry.id}: dataset has ${String(entry.actual ?? "?")}${entry.note === void 0 ? "" : ` (${entry.note})`}`).join("; ")}`
	};
	const unresolved = result.results.filter((entry) => entry.status === "not-found" || entry.status === "unverifiable");
	if (unresolved.length > 0) return {
		status: "unverified",
		note: `dataset cross-check unresolved: ${unresolved.slice(0, NOTE_LIST_CAP).map((entry) => `${entry.id}: ${entry.status}${entry.note === void 0 ? "" : ` (${entry.note})`}`).join("; ")}`
	};
	return {
		status: "verified",
		note: `${result.results.length} dataset citation(s) verified via ctx.dataQuality`
	};
}
/**
* Combine the byte-level and bridge outcomes: `disproven` wins, then
* `contradicted`, then `unverified`, then `insufficient`, then `verified`.
* @param byte - the byte-level outcome.
* @param bridge - the bridge outcome, when the numeric bridge ran.
* @returns the combined status and a merged note.
*/
function combineOutcomes(byte, bridge) {
	if (bridge === void 0) return {
		status: byte.status,
		note: byte.note
	};
	const rank = {
		verified: 0,
		insufficient: 1,
		unverified: 2,
		contradicted: 3,
		disproven: 4
	};
	return {
		status: rank[bridge.status] > rank[byte.status] ? bridge.status : byte.status,
		note: `${byte.note} | ${bridge.note}`
	};
}
//#endregion
//#region src/report-files.ts
/**
* Pure Node helpers for a sealed report directory: a safe relative-path check
* and a recursive file listing used by the bundle/file-list verifier. Zero
* `@deepseek-ai` imports so the standalone CLI can bundle them.
* @module dsh-research-report/report-files
*/
/**
* Whether a manifest path is a normalized, relative, non-escaping path.
* Backslashes are rejected so one manifest cannot read differently on two
* platforms; `manifest.json` itself is never a sealed-file entry.
* @param value - candidate path from a manifest.
* @returns true when the path is safe to join under the report directory.
*/
function isSafeReportPath(value) {
	if (typeof value !== "string" || value === "" || value.includes("\\") || path.posix.isAbsolute(value)) return false;
	if (value === "manifest.json") return false;
	const normalized = path.posix.normalize(value);
	return normalized === value && normalized !== "." && normalized !== ".." && !normalized.startsWith("../");
}
/**
* List every regular file under one report directory as sorted, slash-separated
* relative paths. Directories are traversed; symlinks are listed as entries and
* are never followed.
* @param root - absolute report directory.
* @returns sorted relative file paths.
*/
async function listReportFiles(root) {
	const found = [];
	async function walk(directory, prefix) {
		const entries = await readdir(directory, { withFileTypes: true });
		for (const entry of entries) {
			const relative = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
			const absolute = path.join(directory, entry.name);
			if (entry.isDirectory()) await walk(absolute, relative);
			else if (entry.isFile() || entry.isSymbolicLink()) found.push(relative);
		}
	}
	await walk(root, "");
	return found.sort();
}
//#endregion
//#region src/version.ts
/**
* Single source of truth for the plugin version (stamped by scripts/release.mjs).
* @module dsh-research-report/version
*/
/** The published package version. */
const VERSION = "0.5.5";
//#endregion
//#region src/verify-sealed.ts
/**
* Read-only sealed-report verification: a deterministic, zero-network,
* zero-model fallback that recomputes the seal and audit hashes and re-runs the
* byte-level + integrity claim check. The optional verifier job (spawned over
* `ctx.jobs`) repeats this same deterministic check; it is not a model review.
* @module dsh-research-report/verify-sealed
*/
/** Post-seal files the verifier allows beside the sealed file list. */
const UNSEALED_REPORT_FILES = /* @__PURE__ */ new Set([
	"manifest.json",
	"verifier-note.md",
	"advisory-review.json",
	"signature.json"
]);
/**
* Whether a manifest carries at least one bundled evidence file.
* @param manifest - parsed report manifest.
* @returns true when the report is self-contained for evidence.
*/
function manifestHasBundledEvidence(manifest) {
	return Array.isArray(manifest.files) && manifest.files.some((entry) => typeof entry?.path === "string" && entry.path.startsWith("evidence/"));
}
/** Read one optional journal; a missing journal is an empty string. */
async function readOptional(deps, file) {
	try {
		return await deps.readFile(file);
	} catch {
		return "";
	}
}
/**
* Deterministically verify a sealed report directory: recompute the seal hash,
* the report hash, and the audit-journal hashes, re-run the byte-level +
* integrity check for every claim, and confirm the gap/disproof sections exist.
* Zero network, zero model.
* @param reportDir - the sealed report directory.
* @param expectedSealHash - the seal hash returned at assemble time.
* @param deps - file and evidence readers.
* @returns the verification result.
*/
async function verifySealedReport(reportDir, expectedSealHash, deps) {
	const manifestText = await deps.readFile(path.join(reportDir, "manifest.json"));
	const reportText = await deps.readFile(path.join(reportDir, "report.md"));
	const sealHash = sha256Of(manifestText);
	const manifest = JSON.parse(manifestText);
	const reportHashMatches = sha256Of(reportText) === manifest.reportSha256;
	const verificationText = await readOptional(deps, path.join(reportDir, "verification.jsonl"));
	const disconfirmationText = await readOptional(deps, path.join(reportDir, "disconfirmation.jsonl"));
	const verificationMatches = manifest.verification === void 0 ? verificationText === "" : sha256Of(verificationText) === manifest.verification.sha256;
	const disconfirmationMatches = manifest.disconfirmation === void 0 ? disconfirmationText === "" : sha256Of(disconfirmationText) === manifest.disconfirmation.sha256;
	const journalHashesMatch = verificationMatches && disconfirmationMatches;
	const manifestFiles = Array.isArray(manifest.files) ? manifest.files : void 0;
	let filesChecked = 0;
	let filesMatched = 0;
	const fileProblems = [];
	const unexpectedFiles = [];
	const listedPaths = /* @__PURE__ */ new Set();
	if (manifestFiles !== void 0) {
		for (const entry of manifestFiles) {
			if (typeof entry !== "object" || entry === null || typeof entry.path !== "string" || typeof entry.sha256 !== "string" || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || !/^[0-9a-f]{64}$/u.test(entry.sha256) || !isSafeReportPath(entry.path)) {
				fileProblems.push(`manifest.files has a malformed or unsafe entry: ${JSON.stringify(entry)}`);
				continue;
			}
			if (listedPaths.has(entry.path)) {
				fileProblems.push(`manifest.files repeats path: ${entry.path}`);
				continue;
			}
			listedPaths.add(entry.path);
			filesChecked += 1;
			let content;
			try {
				content = await deps.readFile(path.join(reportDir, entry.path));
			} catch {
				fileProblems.push(`listed sealed file is missing or unreadable: ${entry.path}`);
				continue;
			}
			if (sha256Of(content) !== entry.sha256) fileProblems.push(`listed sealed file hash mismatch: ${entry.path}`);
			else if (Buffer.byteLength(content, "utf8") !== entry.bytes) fileProblems.push(`listed sealed file byte length mismatch: ${entry.path}`);
			else filesMatched += 1;
		}
		for (const required of [
			"report.md",
			"verification.jsonl",
			"disconfirmation.jsonl"
		]) if (!listedPaths.has(required)) fileProblems.push(`manifest.files is missing required sealed file: ${required}`);
		if (deps.listFiles !== void 0) try {
			const actualFiles = await deps.listFiles(reportDir);
			const allowed = /* @__PURE__ */ new Set([...listedPaths, ...UNSEALED_REPORT_FILES]);
			for (const file of actualFiles) if (!allowed.has(file)) unexpectedFiles.push(file);
		} catch (error) {
			fileProblems.push(`cannot list report directory: ${error instanceof Error ? error.message : String(error)}`);
		}
	}
	const filesHashMatches = fileProblems.length === 0 && unexpectedFiles.length === 0;
	const claims = Array.isArray(manifest.claims) ? manifest.claims : [];
	const verdicts = Array.isArray(manifest.verdicts) ? manifest.verdicts : [];
	const manifestEvidence = Array.isArray(manifest.evidence) ? manifest.evidence : [];
	const originVerifiedEvidenceIds = manifestEvidence.filter((entry) => entry.originVerified === true && typeof entry.id === "string").map((entry) => entry.id);
	const originUnverifiedEvidenceIds = manifestEvidence.filter((entry) => entry.originVerified !== true && typeof entry.id === "string").map((entry) => entry.id);
	const originUnverifiedSet = new Set(originUnverifiedEvidenceIds);
	const evidenceById = /* @__PURE__ */ new Map();
	for (const entry of manifestEvidence) if (typeof entry === "object" && entry !== null && typeof entry.id === "string") evidenceById.set(entry.id, entry);
	let sourceFilesChecked = 0;
	let sourceFilesMatched = 0;
	const sourceProblems = [];
	if (deps.readSourceBlob !== void 0) for (const entry of manifestEvidence) {
		if (typeof entry !== "object" || entry === null || entry.sourceFile === void 0) continue;
		const meta = entry.sourceFile;
		if (typeof meta !== "object" || meta === null || typeof meta.sha256 !== "string" || !/^[0-9a-f]{64}$/u.test(meta.sha256) || !Number.isSafeInteger(meta.bytes) || meta.bytes < 0) {
			sourceProblems.push(`evidence ${String(entry.id)} has malformed sourceFile metadata`);
			continue;
		}
		let read;
		try {
			read = await deps.readSourceBlob(meta.sha256);
		} catch (error) {
			sourceProblems.push(`source blob ${meta.sha256} could not be read: ${error instanceof Error ? error.message : String(error)}`);
			continue;
		}
		sourceFilesChecked += 1;
		if (read === void 0 || read.integrity !== "ok") {
			sourceProblems.push(`source blob ${meta.sha256} is ${read?.integrity ?? "missing"}`);
			continue;
		}
		if (read.bytes !== meta.bytes) {
			sourceProblems.push(`source blob ${meta.sha256} is ${read.bytes} bytes, manifest says ${meta.bytes}`);
			continue;
		}
		sourceFilesMatched += 1;
	}
	const sourceFilesMatch = sourceProblems.length === 0;
	const listedEvidenceHashes = /* @__PURE__ */ new Set();
	if (manifestFiles !== void 0) {
		for (const entry of manifestFiles) if (typeof entry === "object" && entry !== null && typeof entry.path === "string" && isSafeReportPath(entry.path) && entry.path.startsWith("evidence/")) {
			const hash = entry.path.slice(9);
			if (/^[0-9a-f]{64}$/u.test(hash)) listedEvidenceHashes.add(hash);
		}
	}
	const bundledEvidence = /* @__PURE__ */ new Map();
	for (const hash of listedEvidenceHashes) try {
		const content = await deps.readFile(path.join(reportDir, "evidence", hash));
		bundledEvidence.set(hash, {
			content,
			integrity: sha256Of(content) === hash ? "ok" : "tampered"
		});
	} catch {
		bundledEvidence.set(hash, {
			content: "",
			integrity: "missing"
		});
	}
	const claimChecks = [];
	for (const claim of claims) {
		const recorded = verdicts.find((verdict) => verdict.claimId === claim.id)?.status ?? "unverified";
		const contents = [];
		let integrityFailed = false;
		const evidenceIds = Array.isArray(claim.evidenceIds) ? claim.evidenceIds : [];
		for (const evidenceId of evidenceIds) {
			const record = evidenceById.get(evidenceId);
			let read;
			if (record !== void 0 && typeof record.sha256 === "string" && bundledEvidence.has(record.sha256)) read = bundledEvidence.get(record.sha256);
			if (read === void 0) read = await deps.readEvidenceContent(evidenceId);
			if (read === void 0 || read.integrity !== "ok") {
				integrityFailed = true;
				break;
			}
			contents.push(read.content);
		}
		const recomputed = integrityFailed ? "contradicted" : verifyClaimText(claim.text, contents).status;
		const originUnverified = evidenceIds.some((evidenceId) => originUnverifiedSet.has(evidenceId));
		claimChecks.push({
			claimId: claim.id,
			recorded,
			recomputed,
			match: recorded === recomputed,
			...originUnverified ? { originUnverified: true } : {}
		});
	}
	const gapSectionPresent = reportText.includes("## Appendix A: Claim verification");
	const disproofSectionPresent = reportText.includes("## Appendix D: Disconfirmation log");
	const sealHashMatches = sealHash === expectedSealHash;
	const ok = sealHashMatches && reportHashMatches && journalHashesMatch && filesHashMatches && sourceFilesMatch && gapSectionPresent && disproofSectionPresent && claimChecks.every((check) => check.match);
	return {
		sealHash,
		sealHashMatches,
		reportHashMatches,
		journalHashesMatch,
		claimChecks,
		originVerifiedEvidenceIds,
		originUnverifiedEvidenceIds,
		filesChecked,
		filesMatched,
		fileProblems,
		unexpectedFiles,
		filesHashMatches,
		sourceFilesChecked,
		sourceFilesMatched,
		sourceProblems,
		sourceFilesMatch,
		gapSectionPresent,
		disproofSectionPresent,
		ok
	};
}
/**
* Render the machine-check section of `verifier-note.md` (deterministic).
* @param result - the sealed-report verification result.
* @returns the machine-check markdown (no trailing newline).
*/
function renderMachineCheckMarkdown(result) {
	const originProvenance = result.originUnverifiedEvidenceIds.length === 0 ? `${result.originVerifiedEvidenceIds.length} origin-verified / 0 caller-supplied` : `${result.originVerifiedEvidenceIds.length} origin-verified / ${result.originUnverifiedEvidenceIds.length} caller-supplied (origin UNVERIFIED: ${result.originUnverifiedEvidenceIds.join(", ")})`;
	const lines = [
		`- Seal hash (sha256 of manifest.json): \`${result.sealHash}\` → ${result.sealHashMatches ? "MATCH" : "MISMATCH"}`,
		`- Report hash (sha256 of report.md): → ${result.reportHashMatches ? "MATCH" : "MISMATCH"}`,
		`- Audit journal hashes (verification.jsonl + disconfirmation.jsonl): → ${result.journalHashesMatch ? "MATCH" : "MISMATCH"}`,
		`- Sealed file list: ${result.filesChecked === 0 ? "legacy (no manifest.files)" : `${result.filesMatched}/${result.filesChecked} listed file(s) match`}`,
		...result.unexpectedFiles.length === 0 ? [] : [`- Unexpected files: ${result.unexpectedFiles.join(", ")}`],
		...result.sourceFilesChecked === 0 ? [] : [`- Preserved source blobs: ${result.sourceFilesMatched}/${result.sourceFilesChecked} match`],
		...result.sourceProblems.length === 0 ? [] : [`- Source blob problems: ${result.sourceProblems.join("; ")}`],
		`- Evidence origin provenance: ${originProvenance}`,
		`- Claims re-checked: ${result.claimChecks.filter((check) => check.match).length}/${result.claimChecks.length} status match`,
		`- Gap section (Appendix A): ${result.gapSectionPresent ? "present" : "MISSING"}`,
		`- Disproof section (Appendix D): ${result.disproofSectionPresent ? "present" : "MISSING"}`,
		`- Overall: ${result.ok ? "OK" : "FAILED"}${result.originUnverifiedEvidenceIds.length === 0 ? "" : " — with unverified evidence origin(s)"}`
	];
	const mismatches = result.claimChecks.filter((check) => !check.match);
	if (mismatches.length > 0) {
		lines.push("", "Claim re-check mismatches:");
		for (const check of mismatches) lines.push(`- ${check.claimId}: recorded ${check.recorded}, recomputed ${check.recomputed}`);
	}
	if (result.fileProblems.length > 0) {
		lines.push("", "Sealed file problems:");
		for (const problem of result.fileProblems) lines.push(`- ${problem}`);
	}
	const unverifiedOriginClaims = result.claimChecks.filter((check) => check.originUnverified === true);
	if (unverifiedOriginClaims.length > 0) {
		lines.push("", "Claims bound to caller-supplied (origin-unverified) evidence:");
		for (const check of unverifiedOriginClaims) lines.push(`- ${check.claimId}`);
	}
	return lines.join("\n");
}
/** The SARIF 2.1.0 schema URI. */
const SARIF_SCHEMA = "https://json.schemastore.org/sarif-2.1.0.json";
/** The tool name recorded in both output formats. */
const VERIFIER_TOOL = "dsh-research-report-verify";
/**
* Build the standalone verification report envelope from a core result.
* `ok` is the conjunction of every check that actually ran: the seal
* comparison only contributes when an expected seal was supplied.
* @param result - the core sealed-report verification result.
* @param reportDir - the verified report directory.
* @param expectedSealHash - the supplied seal hash, or null when none.
* @param claimRecheck - whether claim re-checks ran.
* @param signature - optional external-signature check.
* @param advisory - optional advisory-file summary (non-authoritative).
* @returns the envelope.
*/
function buildVerificationReport(result, reportDir, expectedSealHash, claimRecheck = "rechecked", signature, advisory) {
	const sealHashMatches = expectedSealHash === null ? null : result.sealHashMatches;
	const claimsOk = claimRecheck === "skipped-no-ledger" || result.claimChecks.every((check) => check.match);
	const ok = (sealHashMatches === null || sealHashMatches) && result.reportHashMatches && result.journalHashesMatch && result.filesHashMatches && result.sourceFilesMatch && result.gapSectionPresent && result.disproofSectionPresent && claimsOk && (signature === void 0 || signature.ok);
	return {
		tool: VERIFIER_TOOL,
		schema: "dsh-research-report/verification@v1",
		version: VERSION,
		reportDir,
		expectedSealHash,
		sealHashMatches,
		sealHash: result.sealHash,
		reportHashMatches: result.reportHashMatches,
		journalHashesMatch: result.journalHashesMatch,
		filesChecked: result.filesChecked,
		filesMatched: result.filesMatched,
		fileProblems: result.fileProblems,
		unexpectedFiles: result.unexpectedFiles,
		filesHashMatches: result.filesHashMatches,
		sourceFilesChecked: result.sourceFilesChecked,
		sourceFilesMatched: result.sourceFilesMatched,
		sourceProblems: result.sourceProblems,
		sourceFilesMatch: result.sourceFilesMatch,
		gapSectionPresent: result.gapSectionPresent,
		disproofSectionPresent: result.disproofSectionPresent,
		claimsChecked: claimRecheck === "rechecked" ? result.claimChecks.length : 0,
		claimsMatched: claimRecheck === "rechecked" ? result.claimChecks.filter((check) => check.match).length : 0,
		claimChecks: claimRecheck === "rechecked" ? result.claimChecks : [],
		originVerifiedEvidenceIds: result.originVerifiedEvidenceIds,
		originUnverifiedEvidenceIds: result.originUnverifiedEvidenceIds,
		claimsWithUnverifiedOrigin: claimRecheck === "rechecked" ? result.claimChecks.filter((check) => check.originUnverified === true).length : 0,
		claimRecheck,
		...signature === void 0 ? {} : { signature },
		...advisory === void 0 ? {} : { advisory },
		ok
	};
}
/** Serialize one verification report as pretty-printed JSON. */
function renderVerificationJson(report) {
	return `${JSON.stringify(report, null, 2)}\n`;
}
/** SARIF rule metadata keyed by rule id. */
const SARIF_RULES = [
	{
		id: "seal-hash-mismatch",
		shortDescription: "Recomputed seal hash does not match the expected seal"
	},
	{
		id: "seal-hash-not-compared",
		shortDescription: "No expected seal hash was supplied to compare against"
	},
	{
		id: "report-hash-mismatch",
		shortDescription: "report.md hash does not match manifest.reportSha256"
	},
	{
		id: "journal-hash-mismatch",
		shortDescription: "Audit journal hashes do not match the manifest registrations"
	},
	{
		id: "sealed-file-mismatch",
		shortDescription: "A manifest-listed sealed file is missing, malformed, or does not match its hash/byte length"
	},
	{
		id: "unexpected-report-file",
		shortDescription: "The report directory contains a file outside the sealed file list"
	},
	{
		id: "external-signature-invalid",
		shortDescription: "An external Ed25519 signature is missing or does not verify against the manifest and supplied public key"
	},
	{
		id: "source-blob-mismatch",
		shortDescription: "A preserved original source blob is missing, tampered, or does not match its manifest byte length"
	},
	{
		id: "missing-gap-section",
		shortDescription: "Appendix A (claim verification) is missing"
	},
	{
		id: "missing-disproof-section",
		shortDescription: "Appendix D (disconfirmation log) is missing"
	},
	{
		id: "claim-verdict-mismatch",
		shortDescription: "A claim re-check produced a different verdict than recorded"
	},
	{
		id: "evidence-origin-unverified",
		shortDescription: "An evidence snapshot was supplied by the caller, so its origin string is asserted rather than verified"
	},
	{
		id: "claim-recheck-skipped",
		shortDescription: "Claim re-checks were skipped because no evidence root was supplied"
	}
];
/**
* Render one verification report as a SARIF 2.1.0 document. Every failed check
* becomes a result (`error` for hash/section failures, `warning` for per-claim
* verdict mismatches); a missing expected seal becomes a `note`.
* @param report - the verification report.
* @returns the SARIF 2.1.0 JSON text.
*/
function renderSarif(report) {
	const results = [];
	const add = (ruleId, level, text, uri) => {
		results.push({
			ruleId,
			level,
			message: { text },
			locations: [{ physicalLocation: { artifactLocation: { uri } } }]
		});
	};
	if (report.sealHashMatches === false) add("seal-hash-mismatch", "error", `seal hash ${report.sealHash} does not match the expected seal`, "manifest.json");
	else if (report.sealHashMatches === null) add("seal-hash-not-compared", "note", `seal hash ${report.sealHash} computed but no expected seal was supplied`, "manifest.json");
	if (!report.reportHashMatches) add("report-hash-mismatch", "error", "report.md hash does not match manifest.reportSha256", "report.md");
	if (!report.journalHashesMatch) add("journal-hash-mismatch", "error", "audit journal hashes do not match the manifest registrations", "verification.jsonl");
	for (const problem of report.fileProblems) add("sealed-file-mismatch", "error", problem, "manifest.json");
	for (const file of report.unexpectedFiles) add("unexpected-report-file", "error", `unexpected file in the report directory: ${file}`, file);
	if (report.signature !== void 0 && !report.signature.ok) add("external-signature-invalid", "error", report.signature.reason ?? "external signature verification failed", report.signature.present ? "signature.json" : "manifest.json");
	for (const problem of report.sourceProblems) add("source-blob-mismatch", "error", problem, "manifest.json");
	if (!report.gapSectionPresent) add("missing-gap-section", "error", "Appendix A (claim verification) is missing from report.md", "report.md");
	if (!report.disproofSectionPresent) add("missing-disproof-section", "error", "Appendix D (disconfirmation log) is missing from report.md", "report.md");
	if (report.claimRecheck === "skipped-no-ledger") add("claim-recheck-skipped", "note", "claim re-checks skipped: no --ledger evidence root was supplied", "manifest.json");
	for (const evidenceId of report.originUnverifiedEvidenceIds) add("evidence-origin-unverified", "note", `evidence ${evidenceId}: content was supplied by the caller; the ledger proves its bytes are unchanged, not that it came from the stated origin`, "manifest.json");
	for (const check of report.claimChecks) if (!check.match) add("claim-verdict-mismatch", "warning", `claim ${check.claimId}: recorded ${check.recorded}, recomputed ${check.recomputed}`, "manifest.json");
	const document = {
		$schema: SARIF_SCHEMA,
		version: "2.1.0",
		runs: [{
			tool: { driver: {
				name: VERIFIER_TOOL,
				informationUri: "https://github.com/PerryLink/dsh-research-report",
				version: report.version,
				rules: SARIF_RULES.map((rule) => ({
					id: rule.id,
					shortDescription: { text: rule.shortDescription }
				}))
			} },
			results,
			...report.advisory === void 0 ? {} : { properties: { advisory: report.advisory } }
		}]
	};
	return `${JSON.stringify(document, null, 2)}\n`;
}
//#endregion
//#region src/signature.ts
/**
* Optional detached Ed25519 attestation over a sealed report's manifest bytes.
* The private key is never copied into the report; only `signature.json` is
* written beside the manifest. The deterministic seal (sha256 of manifest.json)
* is unchanged by signing.
* @module dsh-research-report/signature
*/
/** Schema tag of the detached signature file. */
const SIGNATURE_SCHEMA = "dsh-research-report/signature@v1";
/** SHA-256 fingerprint of an Ed25519 public key (SPKI DER). */
function publicKeyFingerprint(publicKey) {
	return createHash("sha256").update(publicKey.export({
		type: "spki",
		format: "der"
	})).digest("hex");
}
function assertEd25519(key, label) {
	if (key.asymmetricKeyType !== "ed25519") throw new Error(`${label} must be an Ed25519 key, got ${String(key.asymmetricKeyType)}`);
}
/**
* Sign one manifest byte string with an Ed25519 private key.
* @param manifestText - exact bytes of `manifest.json`.
* @param privateKeyPem - PEM-encoded Ed25519 private key.
* @param signedAt - ISO-8601 record time (not part of the deterministic seal).
* @returns the JSON text and parsed signature document.
*/
function signManifestText(manifestText, privateKeyPem, signedAt = (/* @__PURE__ */ new Date()).toISOString()) {
	const privateKey = createPrivateKey(privateKeyPem);
	assertEd25519(privateKey, "signing key");
	const publicKey = createPublicKey(privateKey);
	const file = {
		schema: SIGNATURE_SCHEMA,
		algorithm: "ed25519",
		sealHash: sha256Of(manifestText),
		keyFingerprint: publicKeyFingerprint(publicKey),
		signature: sign(null, Buffer.from(manifestText, "utf8"), privateKey).toString("base64"),
		signedAt
	};
	return {
		text: `${JSON.stringify(file, null, 2)}\n`,
		file
	};
}
/**
* Verify a detached signature against the exact manifest bytes and one public
* key. A malformed file or a key/fingerprint mismatch is a failed verification,
* not a throw.
* @param manifestText - exact bytes of `manifest.json`.
* @param signatureText - contents of `signature.json`.
* @param publicKeyPem - PEM-encoded Ed25519 public key.
* @returns the verification outcome with a stable failure reason.
*/
function verifyManifestSignature(manifestText, signatureText, publicKeyPem) {
	let file;
	try {
		file = JSON.parse(signatureText);
	} catch (error) {
		return {
			ok: false,
			reason: `signature.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`
		};
	}
	if (file === null || typeof file !== "object" || file.schema !== "dsh-research-report/signature@v1" || file.algorithm !== "ed25519" || typeof file.sealHash !== "string" || typeof file.keyFingerprint !== "string" || typeof file.signature !== "string" || typeof file.signedAt !== "string") return {
		ok: false,
		reason: "signature.json does not carry the expected signature document shape"
	};
	let publicKey;
	try {
		publicKey = createPublicKey(publicKeyPem);
		assertEd25519(publicKey, "public key");
	} catch (error) {
		return {
			ok: false,
			reason: `public key is not a valid Ed25519 key: ${error instanceof Error ? error.message : String(error)}`
		};
	}
	const fingerprint = publicKeyFingerprint(publicKey);
	const sealHash = sha256Of(manifestText);
	const sealHashMatches = file.sealHash === sealHash;
	if (file.keyFingerprint !== fingerprint) return {
		ok: false,
		reason: "signature key fingerprint does not match the supplied public key",
		keyFingerprint: fingerprint,
		sealHashMatches,
		signedAt: file.signedAt
	};
	if (!sealHashMatches) return {
		ok: false,
		reason: "signature sealHash does not match the current manifest bytes",
		keyFingerprint: fingerprint,
		sealHashMatches: false,
		signedAt: file.signedAt
	};
	let valid = false;
	try {
		valid = verify(null, Buffer.from(manifestText, "utf8"), publicKey, Buffer.from(file.signature, "base64"));
	} catch (error) {
		return {
			ok: false,
			reason: `signature verification failed: ${error instanceof Error ? error.message : String(error)}`,
			keyFingerprint: fingerprint,
			sealHashMatches,
			signedAt: file.signedAt
		};
	}
	return {
		ok: valid,
		...valid ? {} : { reason: "signature does not verify against the manifest bytes" },
		keyFingerprint: fingerprint,
		sealHashMatches,
		signedAt: file.signedAt
	};
}
//#endregion
export { provenanceOf as C, LedgerError as S, sha256OfBytes as T, extractCitations as _, SARIF_SCHEMA as a, verifyClaimText as b, manifestHasBundledEvidence as c, renderVerificationJson as d, verifySealedReport as f, contextLabelOf as g, combineOutcomes as h, verifyManifestSignature as i, renderMachineCheckMarkdown as l, listReportFiles as m, publicKeyFingerprint as n, VERIFIER_TOOL as o, VERSION as p, signManifestText as r, buildVerificationReport as s, SIGNATURE_SCHEMA as t, renderSarif as u, mapBridgeResults as v, sha256Of as w, EvidenceLedger as x, normalizeNumber as y };
