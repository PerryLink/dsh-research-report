/**
 * Optional structured claim annotations and their deterministic checks.
 * Structured claims are additive: the frozen text claim remains authoritative
 * for byte-level citations, and a structure fails closed unless its required
 * literals are present in the claim text and the bound evidence.
 * @module dsh-research-report/structured-claims
 */
/** Numeric token scan used for structured literal presence (matches verify.ts). */
const NUMBER_PATTERN = /-?\d[\d,]*(?:\.\d+)?%?/gu;
function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim() !== '';
}
function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}
/**
 * Validate one declared structure, failing loud on unknown kinds, empty
 * strings, non-finite numbers, malformed ranges, or invalid derived operators.
 * @param value - untrusted structure from a request or tool argument.
 * @throws when the structure is malformed.
 */
export function validateClaimStructure(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new TypeError('claim.structure must be an object');
    }
    const structure = value;
    const kind = structure.kind;
    if (kind === 'quantity') {
        if (!isFiniteNumber(structure.value))
            throw new TypeError('quantity structure requires a finite numeric value');
        if (structure.unit !== undefined && !isNonEmptyString(structure.unit))
            throw new TypeError('quantity structure unit must be a non-empty string');
        if (structure.subject !== undefined && !isNonEmptyString(structure.subject))
            throw new TypeError('quantity structure subject must be a non-empty string');
        return;
    }
    if (kind === 'range') {
        if (!isFiniteNumber(structure.min) || !isFiniteNumber(structure.max))
            throw new TypeError('range structure requires finite numeric min and max');
        if (structure.min > structure.max)
            throw new TypeError('range structure min must be <= max');
        if (structure.unit !== undefined && !isNonEmptyString(structure.unit))
            throw new TypeError('range structure unit must be a non-empty string');
        if (structure.subject !== undefined && !isNonEmptyString(structure.subject))
            throw new TypeError('range structure subject must be a non-empty string');
        return;
    }
    if (kind === 'relation') {
        if (!isNonEmptyString(structure.subject) || !isNonEmptyString(structure.predicate) || !isNonEmptyString(structure.object)) {
            throw new TypeError('relation structure requires non-empty subject, predicate, and object');
        }
        return;
    }
    if (kind === 'derived') {
        if (!['sum', 'difference', 'product', 'ratio'].includes(String(structure.operator))) {
            throw new TypeError('derived structure operator must be sum, difference, product, or ratio');
        }
        if (!Array.isArray(structure.inputs) || structure.inputs.length === 0 || !structure.inputs.every(isFiniteNumber)) {
            throw new TypeError('derived structure requires a non-empty inputs array of finite numbers');
        }
        if ((structure.operator === 'difference' || structure.operator === 'ratio') && structure.inputs.length !== 2) {
            throw new TypeError(`${String(structure.operator)} requires exactly two inputs`);
        }
        if (structure.operator === 'ratio' && structure.inputs[1] === 0) {
            throw new TypeError('ratio structure denominator must be non-zero');
        }
        if (!isFiniteNumber(structure.value))
            throw new TypeError('derived structure requires a finite numeric value');
        if (structure.unit !== undefined && !isNonEmptyString(structure.unit))
            throw new TypeError('derived structure unit must be a non-empty string');
        return;
    }
    throw new TypeError(`unknown claim structure kind ${JSON.stringify(kind)}`);
}
function numbersIn(text) {
    const values = [];
    for (const match of text.matchAll(NUMBER_PATTERN)) {
        const parsed = Number(match[0].replace(/[,%]/gu, ''));
        if (Number.isFinite(parsed))
            values.push(parsed);
    }
    return values;
}
function close(left, right) {
    return Math.abs(left - right) <= 1e-9 * Math.max(1, Math.abs(left), Math.abs(right));
}
function hasNumber(text, value) {
    return numbersIn(text).some(candidate => close(candidate, value));
}
function evidenceHasNumber(contents, value) {
    return contents.some(content => hasNumber(content, value));
}
function evidenceHasText(contents, value) {
    return contents.some(content => content.includes(value));
}
function repeated(values) {
    return values.map(value => String(value)).join(', ');
}
/**
 * Verify one structured annotation. Presence-only checks return `unverified`
 * when required literals are absent; a derived value that disagrees with its
 * operator and operands returns `contradicted`.
 * @param structure - validated structure.
 * @param claimText - the claim's own text.
 * @param evidenceContents - bound snapshot contents.
 * @returns status + note.
 */
export function verifyClaimStructure(structure, claimText, evidenceContents) {
    const missingInClaim = [];
    const missingInEvidence = [];
    const requireNumber = (label, value, requireInClaim = true) => {
        if (requireInClaim && !hasNumber(claimText, value))
            missingInClaim.push(`${label} ${value}`);
        if (!evidenceHasNumber(evidenceContents, value))
            missingInEvidence.push(`${label} ${value}`);
    };
    const requireText = (label, value, requireInClaim = true) => {
        if (requireInClaim && !claimText.includes(value))
            missingInClaim.push(`${label} ${JSON.stringify(value)}`);
        if (!evidenceHasText(evidenceContents, value))
            missingInEvidence.push(`${label} ${JSON.stringify(value)}`);
    };
    let derivedMismatch;
    switch (structure.kind) {
        case 'quantity':
            requireNumber('value', structure.value);
            if (structure.unit !== undefined)
                requireText('unit', structure.unit);
            if (structure.subject !== undefined)
                requireText('subject', structure.subject);
            break;
        case 'range':
            requireNumber('min', structure.min);
            requireNumber('max', structure.max);
            if (structure.unit !== undefined)
                requireText('unit', structure.unit);
            if (structure.subject !== undefined)
                requireText('subject', structure.subject);
            break;
        case 'relation':
            requireText('subject', structure.subject);
            requireText('predicate', structure.predicate);
            requireText('object', structure.object);
            break;
        case 'derived': {
            // The claim text states the result; the operands must be present in the
            // evidence, not necessarily repeated in the claim.
            requireNumber('value', structure.value);
            for (const input of structure.inputs)
                requireNumber('input', input, false);
            if (structure.unit !== undefined)
                requireText('unit', structure.unit);
            const [first, second] = structure.inputs;
            let computed;
            switch (structure.operator) {
                case 'sum':
                    computed = structure.inputs.reduce((total, value) => total + value, 0);
                    break;
                case 'difference':
                    computed = first - second;
                    break;
                case 'product':
                    computed = structure.inputs.reduce((total, value) => total * value, 1);
                    break;
                case 'ratio':
                    computed = first / second;
                    break;
            }
            if (!close(computed, structure.value)) {
                derivedMismatch = `${structure.operator}(${repeated(structure.inputs)}) = ${computed}, not ${structure.value}`;
            }
            break;
        }
        default:
            return { status: 'unverified', note: 'unknown structured claim kind' };
    }
    if (derivedMismatch !== undefined) {
        return { status: 'contradicted', note: `structured derived claim is internally inconsistent: ${derivedMismatch}` };
    }
    if (missingInClaim.length > 0 || missingInEvidence.length > 0) {
        const parts = [];
        if (missingInClaim.length > 0)
            parts.push(`missing from claim text: ${missingInClaim.join(', ')}`);
        if (missingInEvidence.length > 0)
            parts.push(`missing from bound evidence: ${missingInEvidence.join(', ')}`);
        return { status: 'unverified', note: `structured ${structure.kind} check failed: ${parts.join('; ')}` };
    }
    return { status: 'verified', note: `structured ${structure.kind} check passed` };
}
/**
 * Combine the byte-level outcome with a structured check. A verified structure
 * may satisfy the "no checkable citation" case (a relation claim has no number
 * or quoted span), while a failing structure can only lower the outcome.
 * @param byte - the byte-level outcome.
 * @param structured - the structured check outcome.
 * @returns the combined outcome.
 */
export function combineStructureOutcome(byte, structured) {
    if (structured.status === 'verified'
        && byte.status === 'unverified'
        && byte.missing.length === 0
        && byte.contradictions.length === 0) {
        return {
            ...byte,
            status: 'verified',
            note: `${byte.note} | ${structured.note}`,
        };
    }
    const rank = {
        verified: 0,
        insufficient: 1,
        unverified: 2,
        contradicted: 3,
        disproven: 4,
    };
    return {
        ...byte,
        status: rank[structured.status] > rank[byte.status] ? structured.status : byte.status,
        note: `${byte.note} | ${structured.note}`,
    };
}
//# sourceMappingURL=structured-claims.js.map