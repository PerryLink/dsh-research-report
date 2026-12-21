/**
 * CSV cell anchoring with numeric tolerance for structured evidence checks
 * (P0 scope: pure CSV without heavy `.xlsx` runtime dependencies).
 * @module dsh-research-report/csv-anchor
 */
/** One CSV cell anchor verification request. */
export interface CsvCellAnchor {
    /** 1-based data row index (excluding the header row when `hasHeader` is true, default true). */
    readonly row: number;
    /** Column header name (string) or 0-based column index (number). */
    readonly column: string | number;
    /** Expected value (verbatim string or numeric target). */
    readonly expected: string | number;
    /** Absolute numeric tolerance (default 0). */
    readonly absTolerance?: number;
    /** Relative numeric tolerance as a ratio (e.g. 0.01 = 1%, default 0). */
    readonly relTolerance?: number;
    /** Whether row 0 is a header row (default true). */
    readonly hasHeader?: boolean;
}
/** Result of verifying a {@link CsvCellAnchor} against CSV text. */
export interface CsvCellVerification {
    readonly matched: boolean;
    readonly actualRaw?: string;
    readonly actualNumber?: number;
    readonly delta?: number;
    readonly relDelta?: number;
    readonly reason?: string;
}
/**
 * Parse RFC-4180 CSV text into rows of string cells (supports quoted fields,
 * escaped `""`, and CRLF/LF line endings).
 * @param text - raw CSV text.
 * @returns array of rows.
 */
export declare function parseCsvTable(text: string): string[][];
/**
 * Verify a single CSV cell anchor against raw CSV text, supporting both exact
 * string matching and numeric comparison with absolute/relative tolerance.
 * @param csvText - raw CSV snapshot content.
 * @param anchor - target row, column, expected value, and optional tolerances.
 * @returns structured verification verdict.
 */
export declare function verifyCsvCellAnchor(csvText: string, anchor: CsvCellAnchor): CsvCellVerification;
//# sourceMappingURL=csv-anchor.d.ts.map