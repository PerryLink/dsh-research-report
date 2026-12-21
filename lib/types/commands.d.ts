/**
 * Human slash commands for inspecting and verifying sealed reports without
 * creating a model turn. Registration is optional: the plugin mounts these
 * only when the composition provides `ctx.commands`.
 * @module dsh-research-report/commands
 */
import type { Context } from '@deepseek-ai/cordis';
import type { LocalResearchReportService } from './provider-local.js';
/**
 * Register the `/research-report` command on a commands-enabled child context.
 * @param commandCtx - child context that provides `ctx.commands`.
 * @param service - the local provider.
 */
export declare function registerResearchReportCommands(commandCtx: Context, service: LocalResearchReportService): void;
//# sourceMappingURL=commands.d.ts.map