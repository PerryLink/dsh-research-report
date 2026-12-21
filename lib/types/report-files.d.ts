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
export declare function isSafeReportPath(value: string): boolean;
/**
 * List every regular file under one report directory as sorted, slash-separated
 * relative paths. Directories are traversed; symlinks are listed as entries and
 * are never followed.
 * @param root - absolute report directory.
 * @returns sorted relative file paths.
 */
export declare function listReportFiles(root: string): Promise<string[]>;
//# sourceMappingURL=report-files.d.ts.map