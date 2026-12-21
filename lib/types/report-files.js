/**
 * Pure Node helpers for a sealed report directory: a safe relative-path check
 * and a recursive file listing used by the bundle/file-list verifier. Zero
 * `@deepseek-ai` imports so the standalone CLI can bundle them.
 * @module dsh-research-report/report-files
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
/**
 * Whether a manifest path is a normalized, relative, non-escaping path.
 * Backslashes are rejected so one manifest cannot read differently on two
 * platforms; `manifest.json` itself is never a sealed-file entry.
 * @param value - candidate path from a manifest.
 * @returns true when the path is safe to join under the report directory.
 */
export function isSafeReportPath(value) {
    if (typeof value !== 'string' || value === '' || value.includes('\\') || path.posix.isAbsolute(value))
        return false;
    if (value === 'manifest.json')
        return false;
    const normalized = path.posix.normalize(value);
    return normalized === value && normalized !== '.' && normalized !== '..' && !normalized.startsWith('../');
}
/**
 * List every regular file under one report directory as sorted, slash-separated
 * relative paths. Directories are traversed; symlinks are listed as entries and
 * are never followed.
 * @param root - absolute report directory.
 * @returns sorted relative file paths.
 */
export async function listReportFiles(root) {
    const found = [];
    async function walk(directory, prefix) {
        const entries = await readdir(directory, { withFileTypes: true });
        for (const entry of entries) {
            const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
            const absolute = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                await walk(absolute, relative);
            }
            else if (entry.isFile() || entry.isSymbolicLink()) {
                found.push(relative);
            }
        }
    }
    await walk(root, '');
    return found.sort();
}
//# sourceMappingURL=report-files.js.map