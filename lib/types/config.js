/**
 * Config schema and resolution for `dsh-research-report`. Every tunable is a
 * validated {@link Config} field changeable from cordis.yml; the resolution
 * step validates bounds so misconfiguration fails loud at mount.
 * @module dsh-research-report/config
 */
import path from 'node:path';
import z from '@deepseek-ai/schemastery';
/** Schemastery schema: the loader validates and fills defaults before `apply`. */
export const Config = z.object({
    enabled: z.boolean().default(true),
    ledgerRoot: z.string().default('.research-ledger'),
    reportRoot: z.string().default('research-reports'),
    workspaceRoot: z.string(),
    maxEvidenceBytes: z.number().default(2 * 1024 * 1024),
    maxEvidencePerReport: z.number().default(200),
    fetchTimeoutMs: z.number().default(20_000),
    requireJournalMetadata: z.boolean().default(false),
    includeEvidence: z.union(['bound', 'none']).default('bound'),
    maxBundleBytes: z.number().default(64 * 1024 * 1024),
    maxSourceFileBytes: z.number().default(16 * 1024 * 1024),
    signingKeyPath: z.string(),
    advisoryEnabled: z.boolean().default(false),
    advisoryTimeoutMs: z.number().default(60_000),
    advisoryMaxInputBytes: z.number().default(65_536),
    advisoryMaxOutputTokens: z.number().default(512),
});
/** Throw unless `value` is a positive safe integer. */
function assertPositiveInt(name, value) {
    if (!Number.isSafeInteger(value) || value <= 0) {
        throw new TypeError(`${name} must be a positive safe integer, got ${String(value)}`);
    }
}
/**
 * Resolve one configured root to an absolute path. Relative roots anchor at
 * the harness working directory (the workspace the deployment runs in), which
 * keeps the ledger and the sealed reports inside the workspace by default.
 * @param value - the configured root.
 * @param name - the config key, for error messages.
 * @returns the absolute root path.
 */
function resolveRoot(value, name) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new TypeError(`${name} must be a non-empty path`);
    }
    return path.resolve(value);
}
/**
 * Validate raw values and fill explicit defaults. Invalid bounds throw here —
 * misconfiguration fails loud at mount even without the Schemastery loader.
 * @param config - raw (possibly partial) plugin config.
 * @returns the fully resolved config.
 */
export function resolveConfig(config = {}) {
    const maxEvidenceBytes = config.maxEvidenceBytes ?? 2 * 1024 * 1024;
    assertPositiveInt('maxEvidenceBytes', maxEvidenceBytes);
    const maxEvidencePerReport = config.maxEvidencePerReport ?? 200;
    assertPositiveInt('maxEvidencePerReport', maxEvidencePerReport);
    const fetchTimeoutMs = config.fetchTimeoutMs ?? 20_000;
    assertPositiveInt('fetchTimeoutMs', fetchTimeoutMs);
    const includeEvidence = config.includeEvidence ?? 'bound';
    if (includeEvidence !== 'bound' && includeEvidence !== 'none') {
        throw new TypeError(`includeEvidence must be "bound" or "none", got ${JSON.stringify(includeEvidence)}`);
    }
    const maxBundleBytes = config.maxBundleBytes ?? 64 * 1024 * 1024;
    assertPositiveInt('maxBundleBytes', maxBundleBytes);
    const maxSourceFileBytes = config.maxSourceFileBytes ?? 16 * 1024 * 1024;
    assertPositiveInt('maxSourceFileBytes', maxSourceFileBytes);
    const signingKeyRaw = config.signingKeyPath ?? process.env.DSH_RESEARCH_REPORT_SIGNING_KEY_PATH;
    const signingKeyPath = signingKeyRaw === undefined || signingKeyRaw.trim() === ''
        ? undefined
        : path.resolve(signingKeyRaw);
    const advisoryEnabled = config.advisoryEnabled ?? false;
    const advisoryTimeoutMs = config.advisoryTimeoutMs ?? 60_000;
    assertPositiveInt('advisoryTimeoutMs', advisoryTimeoutMs);
    const advisoryMaxInputBytes = config.advisoryMaxInputBytes ?? 65_536;
    assertPositiveInt('advisoryMaxInputBytes', advisoryMaxInputBytes);
    const advisoryMaxOutputTokens = config.advisoryMaxOutputTokens ?? 512;
    assertPositiveInt('advisoryMaxOutputTokens', advisoryMaxOutputTokens);
    const ledgerRootSpec = config.ledgerRoot ?? '.research-ledger';
    const reportRootSpec = config.reportRoot ?? 'research-reports';
    return {
        enabled: config.enabled ?? true,
        ledgerRoot: resolveRoot(ledgerRootSpec, 'ledgerRoot'),
        reportRoot: resolveRoot(reportRootSpec, 'reportRoot'),
        ledgerRootSpec,
        reportRootSpec,
        workspaceRoot: config.workspaceRoot === undefined ? undefined : resolveRoot(config.workspaceRoot, 'workspaceRoot'),
        maxEvidenceBytes,
        maxEvidencePerReport,
        fetchTimeoutMs,
        requireJournalMetadata: config.requireJournalMetadata ?? false,
        includeEvidence,
        maxBundleBytes,
        maxSourceFileBytes,
        signingKeyPath,
        advisoryEnabled,
        advisoryTimeoutMs,
        advisoryMaxInputBytes,
        advisoryMaxOutputTokens,
    };
}
//# sourceMappingURL=config.js.map