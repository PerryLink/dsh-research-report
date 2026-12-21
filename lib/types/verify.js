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
/** Number literal: optional sign, grouped digits, decimals, trailing %. */
const NUMBER_PATTERN = /-?\d[\d,]*(?:\.\d+)?%?/gu;
/** Quoted spans: ASCII double quotes, CJK corner brackets, full-width quotes. */
const QUOTE_PATTERNS = [
    /"([^"\n]{4,200})"/gu,
    /「([^」\n]{2,200})」/gu,
    /“([^“”\n]{4,200})”/gu,
];
/** The tail run of label characters (letters / CJK) ending a context window. */
const LABEL_PATTERN = /[\p{L}\p{N}_（）()%$-]{2,24}$/u;
/**
 * Latin words that are grammatical glue rather than a numeric label. Treating
 * them as labels makes English prose ("the trial was 120 patients") compare
 * every other "was <number>" in the snapshot and falsely disprove the claim.
 */
const WEAK_LATIN_LABELS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'by', 'from', 'as',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had', 'do', 'does', 'did',
    'will', 'would', 'can', 'could', 'may', 'might', 'must', 'should', 'this', 'that', 'these', 'those',
    'it', 'its', 'they', 'their', 'we', 'our', 'also', 'about', 'than', 'more', 'less', 'over', 'under',
    'total', 'reported', 'reports', 'showed', 'shows', 'indicated', 'indicates', 'reached', 'reaches',
    'equals', 'equal', 'approximately', 'nearly', 'around', 'only', 'just', 'some', 'any', 'all',
]);
/**
 * Extract the trailing context label of a number citation: up to 24 characters
 * before the number, trimmed to its trailing label run. Too-short labels are
 * dropped (a weak label would false-positive the contradiction check).
 * @param text - the full claim text.
 * @param index - offset of the number in the text.
 * @returns the label, or undefined when there is no usable one.
 */
export function contextLabelOf(text, index) {
    const window = text.slice(Math.max(0, index - 24), index).trimEnd();
    const match = LABEL_PATTERN.exec(window);
    const label = match?.[0].trim();
    if (label === undefined || label.length < 2)
        return undefined;
    if (/^[A-Za-z]+$/u.test(label) && WEAK_LATIN_LABELS.has(label.toLowerCase()))
        return undefined;
    return label;
}
/**
 * Extract every checkable citation from one claim text: number literals (with
 * their left-context labels) and quoted spans.
 * @param claimText - the claim to analyze.
 * @returns citations in first-seen order (duplicates kept once).
 */
export function extractCitations(claimText) {
    const citations = [];
    const seen = new Set();
    for (const match of claimText.matchAll(NUMBER_PATTERN)) {
        const text = match[0];
        if (seen.has(`number:${text}`))
            continue;
        seen.add(`number:${text}`);
        const context = contextLabelOf(claimText, match.index);
        citations.push(context === undefined ? { kind: 'number', text } : { kind: 'number', text, context });
    }
    for (const pattern of QUOTE_PATTERNS) {
        for (const match of claimText.matchAll(pattern)) {
            const text = match[1];
            if (seen.has(`quote:${text}`))
                continue;
            seen.add(`quote:${text}`);
            citations.push({ kind: 'quote', text });
        }
    }
    return citations;
}
// ── Byte-level verification ─────────────────────────────────────────────────
/** The number token scan window after a context label (bytes of text). */
const CONTEXT_SCAN_WINDOW = 24;
/** Minimum relaxed label length; shorter prefixes are too weak to anchor a value. */
const MIN_RELAXED_LABEL_LENGTH = 3;
/** Normalize a number literal for comparison (drop grouping commas and %). */
export function normalizeNumber(text) {
    return text.replace(/[,%]/gu, '');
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
    // Prefix relaxation exists to tolerate CJK copulas between label and value
    // (毛利率为 42% vs 毛利率 17%). English prefixes such as "wa"/"reven" only
    // match other words and create false contradictions.
    if (!/[\u3400-\u9fff]/u.test(label))
        return anchors;
    const chars = [...label];
    for (let length = chars.length - 1; length >= MIN_RELAXED_LABEL_LENGTH; length--) {
        const prefix = chars.slice(0, length).join('');
        if (!anchors.includes(prefix))
            anchors.push(prefix);
    }
    return anchors;
}
/** The first number literal found in `text` from `from` (fresh regex — no shared lastIndex). */
function numberAfter(text, from) {
    const window = text.slice(from, from + CONTEXT_SCAN_WINDOW);
    const match = /-?\d[\d,]*(?:\.\d+)?%?/u.exec(window);
    return match?.[0];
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
    if (citation.context === undefined)
        return undefined;
    const claimed = normalizeNumber(citation.text);
    let anchorFound = false;
    let conflict;
    const anchors = relaxed ? labelAnchors(citation.context) : [citation.context];
    for (const anchor of anchors) {
        const wordBounded = !/[\u3400-\u9fff]/u.test(anchor);
        const isWordChar = (char) => char !== undefined && /[\p{L}\p{N}_]/u.test(char);
        let searchFrom = 0;
        for (;;) {
            const at = haystack.indexOf(anchor, searchFrom);
            if (at === -1)
                break;
            if (wordBounded && (isWordChar(haystack[at - 1]) || isWordChar(haystack[at + anchor.length]))) {
                searchFrom = at + 1;
                continue;
            }
            anchorFound = true;
            const found = numberAfter(haystack, at + anchor.length);
            if (found !== undefined) {
                if (normalizeNumber(found) === claimed)
                    return undefined;
                conflict ??= found;
            }
            searchFrom = at + anchor.length;
        }
    }
    return anchorFound ? conflict : undefined;
}
/** Cap how many problem citations one note enumerates. */
const NOTE_LIST_CAP = 5;
/**
 * Run the byte-level check of one claim against its bound evidence snapshots.
 * @param claimText - the claim text.
 * @param evidenceContents - the verbatim snapshot contents of the bound evidence.
 * @returns the outcome (never throws).
 */
export function verifyClaimText(claimText, evidenceContents) {
    if (evidenceContents.length === 0) {
        return { status: 'unverified', note: 'claim binds no evidence snapshot', missing: [], contradictions: [] };
    }
    const haystack = evidenceContents.join('\n');
    const citations = extractCitations(claimText);
    if (citations.length === 0) {
        return {
            status: 'unverified',
            note: 'claim carries no checkable citation (number or quoted span); byte-level verification needs a literal to locate',
            missing: [],
            contradictions: [],
        };
    }
    const missing = [];
    const contradictions = [];
    for (const citation of citations) {
        if (citation.kind === 'quote') {
            if (!haystack.includes(citation.text))
                missing.push(`"${citation.text}"`);
            continue;
        }
        // The label check runs BEFORE presence is accepted: a number that also
        // occurs under another label (e.g. "净利率 42%") must not launder
        // "毛利率为 42%" into verified when the snapshot says 毛利率 17%. It also
        // runs when the number is absent, preserving the original contradiction
        // path; a label occurrence carrying the claimed value wins.
        const present = haystack.includes(citation.text);
        const different = anchoredContradiction(haystack, citation, present);
        if (different !== undefined) {
            contradictions.push(`${citation.context}: claim says ${citation.text}, snapshot says ${different}`);
            continue;
        }
        if (present)
            continue;
        missing.push(citation.text);
    }
    if (contradictions.length > 0) {
        return {
            status: 'disproven',
            note: `disproves the claim: ${contradictions.slice(0, NOTE_LIST_CAP).join('; ')}`,
            missing,
            contradictions,
        };
    }
    if (missing.length > 0) {
        return {
            status: 'insufficient',
            note: `insufficient evidence: citation(s) not found in bound evidence: ${missing.slice(0, NOTE_LIST_CAP).join(', ')}`,
            missing,
            contradictions,
        };
    }
    return {
        status: 'verified',
        note: `${citations.length} citation(s) located verbatim in the bound snapshot(s)`,
        missing,
        contradictions,
    };
}
// ── The numeric bridge mapping ──────────────────────────────────────────────
/**
 * Map one bridge result set onto the verdict vocabulary. `mismatch` maps to
 * `disproven` (the dataset content explicitly falsifies the citation);
 * `not-found`/`unverifiable` map to `unverified`.
 * @param result - the dataQuality outcome.
 * @returns the mapped status plus a human-readable note.
 */
export function mapBridgeResults(result) {
    const mismatch = result.results.filter(entry => entry.status === 'mismatch');
    if (mismatch.length > 0) {
        const detail = mismatch
            .slice(0, NOTE_LIST_CAP)
            .map(entry => `${entry.id}: dataset has ${String(entry.actual ?? '?')}${entry.note === undefined ? '' : ` (${entry.note})`}`)
            .join('; ');
        return { status: 'disproven', note: `dataset cross-check disproves: ${detail}` };
    }
    const unresolved = result.results.filter(entry => entry.status === 'not-found' || entry.status === 'unverifiable');
    if (unresolved.length > 0) {
        const detail = unresolved
            .slice(0, NOTE_LIST_CAP)
            .map(entry => `${entry.id}: ${entry.status}${entry.note === undefined ? '' : ` (${entry.note})`}`)
            .join('; ');
        return { status: 'unverified', note: `dataset cross-check unresolved: ${detail}` };
    }
    return { status: 'verified', note: `${result.results.length} dataset citation(s) verified via ctx.dataQuality` };
}
/**
 * Combine the byte-level and bridge outcomes: `disproven` wins, then
 * `contradicted`, then `unverified`, then `insufficient`, then `verified`.
 * @param byte - the byte-level outcome.
 * @param bridge - the bridge outcome, when the numeric bridge ran.
 * @returns the combined status and a merged note.
 */
export function combineOutcomes(byte, bridge) {
    if (bridge === undefined)
        return { status: byte.status, note: byte.note };
    const rank = { verified: 0, insufficient: 1, unverified: 2, contradicted: 3, disproven: 4 };
    const status = rank[bridge.status] > rank[byte.status] ? bridge.status : byte.status;
    return { status, note: `${byte.note} | ${bridge.note}` };
}
//# sourceMappingURL=verify.js.map