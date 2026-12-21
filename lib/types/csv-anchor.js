/**
 * CSV cell anchoring with numeric tolerance for structured evidence checks
 * (P0 scope: pure CSV without heavy `.xlsx` runtime dependencies).
 * @module dsh-research-report/csv-anchor
 */
/**
 * Parse RFC-4180 CSV text into rows of string cells (supports quoted fields,
 * escaped `""`, and CRLF/LF line endings).
 * @param text - raw CSV text.
 * @returns array of rows.
 */
export function parseCsvTable(text) {
    const clean = text.replace(/^\uFEFF/u, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < clean.length; i += 1) {
        const ch = clean[i];
        if (inQuotes) {
            if (ch === '"') {
                if (clean[i + 1] === '"') {
                    cell += '"';
                    i += 1;
                }
                else {
                    inQuotes = false;
                }
            }
            else {
                cell += ch;
            }
            continue;
        }
        if (ch === '"') {
            inQuotes = true;
            continue;
        }
        if (ch === ',') {
            row.push(cell);
            cell = '';
            continue;
        }
        if (ch === '\r' || ch === '\n') {
            if (ch === '\r' && clean[i + 1] === '\n')
                i += 1;
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
            continue;
        }
        cell += ch;
    }
    if (cell.length > 0 || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }
    return rows;
}
/** Parse a financial/tabular numeric cell (handles commas, `%`, and accounting `(123)` negatives). */
function parseTabularNumber(raw) {
    let trimmed = raw.trim();
    if (trimmed.length === 0)
        return undefined;
    let negative = false;
    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
        negative = true;
        trimmed = trimmed.slice(1, -1).trim();
    }
    const isPercent = trimmed.endsWith('%');
    if (isPercent)
        trimmed = trimmed.slice(0, -1).trim();
    const cleaned = trimmed.replaceAll(',', '').replace(/^[$¥€£]/u, '');
    if (!/^[+-]?\d+(?:\.\d+)?$/u.test(cleaned))
        return undefined;
    const value = Number(cleaned);
    if (!Number.isFinite(value))
        return undefined;
    return negative ? -value : value;
}
/**
 * Verify a single CSV cell anchor against raw CSV text, supporting both exact
 * string matching and numeric comparison with absolute/relative tolerance.
 * @param csvText - raw CSV snapshot content.
 * @param anchor - target row, column, expected value, and optional tolerances.
 * @returns structured verification verdict.
 */
export function verifyCsvCellAnchor(csvText, anchor) {
    const table = parseCsvTable(csvText);
    if (table.length === 0) {
        return { matched: false, reason: 'CSV table is empty' };
    }
    const hasHeader = anchor.hasHeader ?? true;
    const header = hasHeader ? (table[0] ?? []) : [];
    const dataRowIndex = hasHeader ? anchor.row : anchor.row - 1;
    if (!Number.isInteger(anchor.row) || anchor.row < 1 || dataRowIndex >= table.length) {
        return { matched: false, reason: `CSV row ${anchor.row} is out of range` };
    }
    let colIndex;
    if (typeof anchor.column === 'number') {
        colIndex = anchor.column;
    }
    else {
        colIndex = header.findIndex(col => col.trim() === anchor.column);
        if (colIndex < 0) {
            return { matched: false, reason: `CSV column ${JSON.stringify(anchor.column)} not found` };
        }
    }
    const targetRow = table[dataRowIndex];
    if (targetRow === undefined || colIndex < 0 || colIndex >= targetRow.length) {
        return { matched: false, reason: `CSV column index ${colIndex} is out of range` };
    }
    const actualRaw = targetRow[colIndex].trim();
    if (typeof anchor.expected === 'number') {
        const actualNumber = parseTabularNumber(actualRaw);
        if (actualNumber === undefined) {
            return { matched: false, actualRaw, reason: `cell value ${JSON.stringify(actualRaw)} is not numeric` };
        }
        const delta = Math.abs(actualNumber - anchor.expected);
        const relDelta = anchor.expected === 0 ? (delta === 0 ? 0 : Number.POSITIVE_INFINITY) : delta / Math.abs(anchor.expected);
        const absTol = anchor.absTolerance ?? 0;
        const relTol = anchor.relTolerance ?? 0;
        const matched = delta <= absTol || (relTol > 0 && relDelta <= relTol);
        return {
            matched,
            actualRaw,
            actualNumber,
            delta,
            relDelta,
            ...(matched ? {} : { reason: `numeric delta ${delta} exceeds tolerance (abs=${absTol}, rel=${relTol})` }),
        };
    }
    const matched = actualRaw === anchor.expected.trim();
    return {
        matched,
        actualRaw,
        ...(matched ? {} : { reason: `expected ${JSON.stringify(anchor.expected)}, got ${JSON.stringify(actualRaw)}` }),
    };
}
//# sourceMappingURL=csv-anchor.js.map