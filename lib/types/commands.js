/**
 * Human slash commands for inspecting and verifying sealed reports without
 * creating a model turn. Registration is optional: the plugin mounts these
 * only when the composition provides `ctx.commands`.
 * @module dsh-research-report/commands
 */
import path from 'node:path';
import { buildTrail } from "./tools/research-trail.js";
import { renderMachineCheckMarkdown } from "./verify-sealed.js";
/** Slash-command grammar advertised in the command input hint. */
const USAGE = [
    'Usage: /research-report <command>',
    '  list [n]              list sealed reports (newest first; default 10)',
    '  latest                show the newest sealed report',
    '  verify [selector]     verify the newest report, a seal-hash prefix, or a report dir relative to the report root',
    '  trail [n]             render the claim → evidence → verdict trail for this session ledger',
    '  help                  show this help',
].join('\n');
function parseLimit(raw, fallback, max) {
    if (raw === undefined)
        return fallback;
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < 1)
        throw new Error(`limit must be a positive integer, got ${JSON.stringify(raw)}`);
    return Math.min(value, max);
}
function countsText(report) {
    return ['verified', 'unverified', 'contradicted', 'insufficient', 'disproven']
        .map(status => `${status} ${report.verdicts[status]}`)
        .join(' / ');
}
function reportDetail(report) {
    return [
        `topic: ${report.topic}`,
        `title: ${report.title}`,
        `seal: ${report.sealHash}`,
        `generated: ${report.generatedAt}`,
        `evidence: ${report.evidenceCount} (bundled files: ${report.bundledEvidenceFiles})`,
        `claims: ${report.claimCount} (${countsText(report)})`,
        `report: ${report.reportFile}`,
        `manifest: ${report.manifestFile}`,
    ].join('\n');
}
function findReport(reports, reportRoot, selector) {
    if (selector === '' || selector.toLowerCase() === 'latest') {
        const latest = reports[0];
        if (latest === undefined)
            throw new Error(`no sealed reports under ${reportRoot}`);
        return latest;
    }
    if (/^[0-9a-f]{4,64}$/iu.test(selector)) {
        const prefix = selector.toLowerCase();
        const matches = reports.filter(report => report.sealHash.startsWith(prefix));
        if (matches.length === 0)
            throw new Error(`no sealed report with seal prefix "${selector}" under ${reportRoot}`);
        if (matches.length > 1) {
            throw new Error(`seal prefix "${selector}" is ambiguous (${matches.map(report => report.sealHash.slice(0, 12)).join(', ')})`);
        }
        return matches[0];
    }
    const candidate = path.resolve(reportRoot, selector);
    const relative = path.relative(reportRoot, candidate);
    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error('report selector must stay under the session report root');
    }
    const report = reports.find(entry => path.resolve(entry.reportDir) === candidate);
    if (report === undefined)
        throw new Error(`no sealed report at ${selector} under ${reportRoot}`);
    return report;
}
/**
 * Register the `/research-report` command on a commands-enabled child context.
 * @param commandCtx - child context that provides `ctx.commands`.
 * @param service - the local provider.
 */
export function registerResearchReportCommands(commandCtx, service) {
    commandCtx.commands.register({
        name: 'research-report',
        description: 'List, inspect, and deterministically verify sealed research reports (no model turn).',
        input: { hint: 'list [n] | latest | verify [latest|seal-prefix|report-dir] | trail [n]' },
        handler: async ({ agent, rawInput, signal }) => {
            const tokens = rawInput.trim() === '' ? [] : rawInput.trim().split(/\s+/u);
            const action = tokens[0]?.toLowerCase() ?? 'help';
            try {
                signal.throwIfAborted();
                switch (action) {
                    case 'help':
                        return { kind: 'success', text: USAGE };
                    case 'list': {
                        const limit = parseLimit(tokens[1], 10, 50);
                        const scan = await service.scanSealedReports(agent.session);
                        if (scan.reports.length === 0) {
                            return {
                                kind: 'success',
                                text: [
                                    `no sealed reports under ${scan.reportRoot}`,
                                    ...(scan.problems.length === 0 ? [] : [`invalid manifest(s): ${scan.problems.length}`]),
                                ].join('\n'),
                            };
                        }
                        const lines = [`sealed reports under ${scan.reportRoot} (${scan.reports.length}, newest first):`];
                        for (const [index, report] of scan.reports.slice(0, limit).entries()) {
                            lines.push('', `${index + 1}. ${report.topic} — ${report.title}`, `   seal: ${report.sealHash.slice(0, 12)} | ${report.generatedAt} | claims ${report.claimCount} (${countsText(report)}) | evidence ${report.evidenceCount} | bundle ${report.bundledEvidenceFiles}`, `   dir: ${report.reportDir}`);
                        }
                        if (scan.reports.length > limit)
                            lines.push('', `… and ${scan.reports.length - limit} more (raise the limit, max 50)`);
                        if (scan.problems.length > 0)
                            lines.push('', `skipped ${scan.problems.length} invalid manifest(s):`, ...scan.problems.slice(0, 3).map(problem => `- ${problem.reportDir}: ${problem.reason}`));
                        return { kind: 'success', text: lines.join('\n') };
                    }
                    case 'latest': {
                        const scan = await service.scanSealedReports(agent.session);
                        const report = scan.reports[0];
                        if (report === undefined)
                            return { kind: 'error', text: `no sealed reports under ${scan.reportRoot}` };
                        return { kind: 'success', text: reportDetail(report) };
                    }
                    case 'verify': {
                        const scan = await service.scanSealedReports(agent.session);
                        const report = findReport(scan.reports, scan.reportRoot, tokens[1] ?? 'latest');
                        const result = await service.verifySealedReport(report.reportDir, report.sealHash, agent.session);
                        const text = [
                            `report: ${report.reportDir}`,
                            '',
                            renderMachineCheckMarkdown(result),
                        ].join('\n');
                        return result.ok ? { kind: 'success', text } : { kind: 'error', text };
                    }
                    case 'trail': {
                        const limit = parseLimit(tokens[1], 100, 500);
                        const [summary, evidence, claims] = await Promise.all([
                            service.summarize(agent.session),
                            service.listEvidence(agent.session),
                            service.listClaims(agent.session),
                        ]);
                        const trail = buildTrail({ summary, evidence, claims, now: new Date(), limit });
                        return { kind: 'success', text: trail.markdown };
                    }
                    default:
                        return { kind: 'error', text: `unknown subcommand "${action}"\n\n${USAGE}` };
                }
            }
            catch (error) {
                if (signal.aborted)
                    return { kind: 'error', text: 'research-report command cancelled' };
                return { kind: 'error', text: `research-report: ${error instanceof Error ? error.message : String(error)}` };
            }
        },
    });
}
//# sourceMappingURL=commands.js.map