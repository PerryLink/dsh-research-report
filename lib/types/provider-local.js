/**
 * The local Provider of the research-report seam: assembles the filesystem
 * evidence ledger, the byte-level verifier, the optional numeric bridge, and
 * the sealing renderer into the `ctx.researchReport` service implementation.
 * @module dsh-research-report/provider-local
 */
import { appendFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { KNOWN_SESSION_EVENT_TYPES } from '@deepseek-ai/dsh-session';
import { buildManifest, configFingerprint, MANIFEST_SCHEMA, renderReportMarkdown, serializeDisconfirmationJournal, serializeManifest, serializeVerificationJournal, slugify, validateAssembleRequest, versionIdOf, } from "./assemble.js";
import { isDoiOrigin, validateDoi } from "./doi.js";
import { captureSnapshot, gatherCandidates, resolveWorkspacePath, toWorkspaceRelative } from "./gather.js";
import { EvidenceLedger, LedgerError, provenanceOf, sha256Of, sha256OfBytes } from "./ledger.js";
import { ResearchReportService } from "./service.js";
import { combineOutcomes, mapBridgeResults, verifyClaimText } from "./verify.js";
import { renderMachineCheckMarkdown, verifySealedReport as runSealedVerification } from "./verify-sealed.js";
import { listReportFiles } from "./report-files.js";
import { projectSessionEvents, SESSION_PROJECTION_VERSION } from "./session-evidence.js";
import { signManifestText } from "./signature.js";
import { combineStructureOutcome, verifyClaimStructure } from "./structured-claims.js";
import { resolveAdvisoryRoute, runAdvisoryCall } from "./advisory-model.js";
import { ADVISORY_FILE, ADVISORY_SCHEMA, buildAdvisoryPrompt, parseAdvisoryOutput, serializeAdvisoryReview, } from "./advisory.js";
import { VERSION } from "./version.js";
/** A loud provider failure with a machine-routable code. */
export class ResearchReportError extends Error {
    /** The machine-routable failure code. */
    code;
    constructor(code, message) {
        super(message);
        this.name = 'ResearchReportError';
        this.code = code;
    }
}
/**
 * A fail-loud pre-seal interception: the pre-delivery re-audit surfaced hard
 * failure signals (verdict drift, tampered/missing bound evidence, or an
 * audit-journal serialization failure), so the report is not sealed.
 */
export class SealBlockedError extends Error {
    /** The machine-routable failure code. */
    code = 'SEAL_BLOCKED';
    /** The concrete blocking reasons. */
    reasons;
    constructor(reasons) {
        super(`seal blocked: ${reasons.join('; ')}`);
        this.name = 'SealBlockedError';
        this.reasons = reasons;
    }
}
/**
 * The shipped persistence layers refuse a session log carrying an event type
 * they do not know (unless the event carries the envelope's `ignorable`
 * marker, which live `Session.append` does not expose), and no released line
 * offers a plugin event-registration surface — so the `research-report/*`
 * events are appended only when the host build already knows them. On the
 * `0.1.6-alpha.2` line `Session.append`'s third parameter is a `SurfaceIntent`
 * for surface-eligible types only, so a non-surface audit type still cannot be
 * stamped and this gate stays the only correct shape. The ledger journals are
 * always the durable source of truth; these events are the in-log audit mirror
 * and activate automatically once the host learns the vocabulary.
 * @param session - the owning session, when known.
 * @param type - the event type.
 * @param append - the typed append thunk.
 */
function appendAudit(session, type, append) {
    if (session === undefined)
        return;
    if (!KNOWN_SESSION_EVENT_TYPES.has(type))
        return;
    append();
}
/**
 * Project one full-vocabulary verdict onto the frozen three-state result item.
 * `insufficient` folds to `unverified` and `disproven` folds to `contradicted`
 * for the cross-plugin surface (sibling plugins only read the frozen
 * three-state vocabulary); the richer verdict stays available in the manifest
 * and the in-package detail result.
 * @param verdict - the full verdict.
 * @returns the frozen result item.
 */
function projectFrozenVerdict(verdict) {
    if (verdict.status === 'insufficient') {
        return {
            claimId: verdict.claimId,
            status: 'unverified',
            ...(verdict.note === undefined
                ? { note: 'insufficient evidence' }
                : { note: `insufficient evidence: ${verdict.note}` }),
        };
    }
    if (verdict.status === 'disproven') {
        return {
            claimId: verdict.claimId,
            status: 'contradicted',
            ...(verdict.note === undefined ? { note: 'disproven' } : { note: `disproven: ${verdict.note}` }),
        };
    }
    return {
        claimId: verdict.claimId,
        status: verdict.status,
        ...(verdict.note === undefined ? {} : { note: verdict.note }),
    };
}
/** Order-independent comparison of evidence object hash sets. */
function sameEvidenceSet(a, b) {
    if (a.length !== b.length)
        return false;
    const sortedA = [...a].sort();
    const sortedB = [...b].sort();
    return sortedA.every((hash, index) => hash === sortedB[index]);
}
/**
 * Project one ledger index line onto the evidence read view, normalizing the
 * provenance markers (legacy lines without one count as origin-unverified).
 * @param record - the durable index line.
 * @returns the record with exactly one provenance marker.
 */
function evidenceRecordOf(record) {
    return { ...record, ...provenanceOf(record) };
}
/**
 * Project one full verdict onto its durable journal fields (status, note, and
 * the origin-provenance caveat). Keeps `claimId`/`at` with the caller.
 * @param verdict - the full verification verdict.
 * @returns the journal fields.
 */
function verdictFields(verdict) {
    return {
        status: verdict.status,
        ...(verdict.note === undefined ? {} : { note: verdict.note }),
        ...(verdict.originUnverified === true ? { originUnverified: true } : {}),
        ...(verdict.originUnverifiedEvidenceIds === undefined ? {} : { originUnverifiedEvidenceIds: verdict.originUnverifiedEvidenceIds }),
    };
}
/**
 * Project one durable verdict journal line onto the claim-view verdict.
 * @param verdict - the latest stored verdict.
 * @returns the read view (status, note, provenance, timestamp).
 */
function storedVerdictOf(verdict) {
    return {
        claimId: verdict.claimId,
        status: verdict.status,
        ...(verdict.note === undefined ? {} : { note: verdict.note }),
        ...(verdict.originUnverified === true ? { originUnverified: true } : {}),
        ...(verdict.originUnverifiedEvidenceIds === undefined ? {} : { originUnverifiedEvidenceIds: verdict.originUnverifiedEvidenceIds }),
        at: verdict.at,
    };
}
/**
 * Serialize one audit journal defensively. A serialization failure is a hard
 * pre-seal signal — it appends to the block reasons and throws
 * {@link SealBlockedError} rather than being silently skipped.
 * @param serialize - the journal serializer thunk.
 * @param label - the journal name for the block reason.
 * @param blockedReasons - the accumulating block reasons.
 * @returns the serialized journal text.
 */
function serializeJournalOrThrow(serialize, label, blockedReasons) {
    try {
        return serialize();
    }
    catch (error) {
        blockedReasons.push(`${label} serialization failed: ${error instanceof Error ? error.message : String(error)}`);
        throw new SealBlockedError(blockedReasons);
    }
}
/**
 * Validate a sessionRef anchor. A malformed anchor is a loud registration
 * failure — session-anchored evidence must point at a real, ordered log range.
 * @param ref - the anchor to validate.
 */
function validateSessionRef(ref) {
    if (typeof ref.sessionId !== 'string' || ref.sessionId.trim() === '') {
        throw new ResearchReportError('INVALID_SESSION_REF', 'sessionRef.sessionId must be a non-empty string');
    }
    const { start, end } = ref.eventRange;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start) {
        throw new ResearchReportError('INVALID_SESSION_REF', `sessionRef.eventRange must be a non-negative [start, end] range with start <= end, got [${String(start)}, ${String(end)}]`);
    }
}
/** Best-effort media type by extension for preserved source files. */
const SOURCE_MEDIA_TYPES = {
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.csv': 'text/csv',
    '.json': 'application/json',
    '.txt': 'text/plain',
    '.md': 'text/markdown',
    '.html': 'text/html',
    '.htm': 'text/html',
    '.xml': 'application/xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.zip': 'application/zip',
};
function mediaTypeOfPath(filePath) {
    return SOURCE_MEDIA_TYPES[path.extname(filePath).toLowerCase()];
}
/**
 * Start the read-only verifier job: re-run the deterministic sealed-report
 * verification and append its result to `verifier-note.md`. This is a
 * deterministic re-verification, not a model review. The re-verification text
 * rides the job's output ring through {@link JobHandle.append}, which is this
 * line's only producer-side stream writer.
 * @param job - the registry-issued producer face (id + ring writers).
 * @param verify - deterministic verification thunk bound to the report's ledger.
 * @param notePath - the `verifier-note.md` path to append to.
 * @returns the job hooks.
 */
function startVerifierJob(job, verify, notePath) {
    const done = Promise.withResolvers();
    let settled = false;
    const settle = (outcome) => {
        if (settled)
            return;
        settled = true;
        done.resolve(outcome);
    };
    void verify()
        .then(async (result) => {
        const review = [
            '',
            '### Re-verification (read-only, deterministic)',
            '',
            'This re-run recomputes the same deterministic verification from the',
            'sealed directory. It is not a model review.',
            '',
            '```',
            renderMachineCheckMarkdown(result),
            '```',
            '',
        ].join('\n');
        await appendFile(notePath, review, 'utf8');
        job.append(review);
        settle({ status: 'completed', detail: 'verifier note appended' });
    })
        .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        settle({ status: 'failed', detail: message.length > 200 ? `${message.slice(0, 197)}…` : message });
    });
    return {
        cancel(reason) {
            settle({ status: 'killed', detail: `cancelled: ${reason ?? 'no reason given'}` });
        },
        done: done.promise,
    };
}
/**
 * Write the separate advisory document atomically. The temporary file lives
 * beside the report version directory, not inside the sealed report directory,
 * so a concurrent verifier's unexpected-file check cannot observe it.
 */
async function writeAdvisoryFile(reportDir, review) {
    const temporary = path.join(path.dirname(reportDir), `.${path.basename(reportDir)}.${randomUUID()}.advisory.tmp`);
    try {
        await writeFile(temporary, serializeAdvisoryReview(review), 'utf8');
        await rename(temporary, path.join(reportDir, ADVISORY_FILE));
    }
    finally {
        await rm(temporary, { force: true }).catch(() => undefined);
    }
}
/**
 * Start the optional advisory model review job. It settles promptly on
 * cancellation/timeout, writes `advisory-review.json`, and never touches the
 * manifest, verdicts, or seal. The job is unowned like the deterministic
 * verifier job, so the harness's minimal test agents can run it without a
 * live agent registry; it is visible to job readers of the same profile.
 */
function startAdvisoryJob(job, input) {
    void job;
    const done = Promise.withResolvers();
    let settled = false;
    const settle = (outcome) => {
        if (settled)
            return;
        settled = true;
        done.resolve(outcome);
    };
    const abort = new AbortController();
    let timedOut = false;
    let cancelledReason;
    let rejectRace;
    const race = new Promise((_resolve, reject) => {
        rejectRace = reject;
    });
    const timer = setTimeout(() => {
        timedOut = true;
        abort.abort('advisory timeout');
        rejectRace?.(new Error('advisory timeout'));
    }, input.timeoutMs);
    const base = (status, extra = {}) => ({
        schema: ADVISORY_SCHEMA,
        layer: 'advisory',
        authority: 'non-authoritative-model-opinion',
        reportDir: input.reportDir,
        sealHash: input.sealHash,
        generatedAt: new Date().toISOString(),
        trigger: 'post-seal-job',
        status,
        model: { provider: input.route.provider, model: input.route.model },
        input: input.inputSummary,
        ...extra,
    });
    const rawForFile = (text) => text.length > 16_000 ? `${text.slice(0, 16_000)}\n…` : text;
    const writeTerminal = async (status, extra) => {
        try {
            await writeAdvisoryFile(input.reportDir, base(status, extra));
        }
        catch {
            // The seal is already durable; a missing advisory file must not fail it.
        }
    };
    const run = async () => {
        try {
            const result = await Promise.race([
                runAdvisoryCall(input.ctx, input.route, input.prompt.text, {
                    maxOutputTokens: input.maxOutputTokens,
                    ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId }),
                    signal: abort.signal,
                }),
                race,
            ]);
            if (cancelledReason !== undefined) {
                await writeTerminal('cancelled', { error: { code: 'CANCELLED', message: cancelledReason } });
                settle({ status: 'killed', detail: `advisory cancelled: ${cancelledReason}` });
                return;
            }
            if (timedOut) {
                await writeTerminal('failed', { error: { code: 'TIMEOUT', message: `advisory call exceeded ${input.timeoutMs} ms` } });
                settle({ status: 'failed', detail: `advisory timeout after ${input.timeoutMs} ms` });
                return;
            }
            if (result.finishKind !== 'stop') {
                await writeTerminal('unparsed', {
                    error: { code: 'INCOMPLETE_OUTPUT', message: `model finished with ${result.finishKind}` },
                    rawText: rawForFile(result.text),
                });
                settle({ status: 'completed', detail: `advisory output incomplete (${result.finishKind})` });
                return;
            }
            const parsed = parseAdvisoryOutput(result.text, new Set(input.prompt.claimIds));
            if (parsed.status === 'unparsed') {
                await writeTerminal('unparsed', {
                    ...(parsed.error === undefined ? {} : { error: { code: 'UNPARSED_OUTPUT', message: parsed.error } }),
                    rawText: rawForFile(result.text),
                });
                settle({ status: 'completed', detail: 'advisory output could not be parsed' });
                return;
            }
            await writeTerminal('completed', {
                ...(parsed.summary === undefined ? {} : { summary: parsed.summary }),
                ...(parsed.findings === undefined ? {} : { findings: parsed.findings }),
                ...(parsed.droppedFindings === undefined ? {} : { droppedFindings: parsed.droppedFindings }),
            });
            settle({ status: 'completed', detail: 'advisory review written' });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (cancelledReason !== undefined) {
                await writeTerminal('cancelled', { error: { code: 'CANCELLED', message: cancelledReason } });
                settle({ status: 'killed', detail: `advisory cancelled: ${cancelledReason}` });
            }
            else if (timedOut) {
                await writeTerminal('failed', { error: { code: 'TIMEOUT', message: `advisory call exceeded ${input.timeoutMs} ms` } });
                settle({ status: 'failed', detail: `advisory timeout after ${input.timeoutMs} ms` });
            }
            else {
                await writeTerminal('failed', { error: { code: 'ADVISORY_FAILED', message } });
                settle({ status: 'failed', detail: message.length > 200 ? `${message.slice(0, 197)}…` : message });
            }
        }
        finally {
            clearTimeout(timer);
        }
    };
    void run();
    return {
        cancel(reason) {
            if (settled)
                return;
            if (cancelledReason === undefined)
                cancelledReason = reason ?? 'cancelled';
            abort.abort(cancelledReason);
            rejectRace?.(new Error('advisory cancelled'));
        },
        done: done.promise,
    };
}
/**
 * The local `ctx.researchReport` implementation. Everything durable lives in
 * the filesystem ledger; the service adds policy (caps), verification, and
 * sealing on top.
 */
export class LocalResearchReportService extends ResearchReportService {
    /** Per-root ledgers, cached so each keeps its own write queue. */
    ledgers = new Map();
    /** The resolved plugin config. */
    config;
    /** Absolute workspace root for local capture and path display. */
    workspaceRoot;
    /**
     * @param ctx - the plugin context.
     * @param config - the resolved plugin config.
     * @param workspaceRoot - absolute workspace root (the harness cwd).
     */
    constructor(ctx, config, workspaceRoot) {
        super(ctx);
        this.config = config;
        this.workspaceRoot = workspaceRoot;
    }
    /** The web seam, resolved at call time (HMR-safe; may be absent). */
    get web() {
        return this.ctx.get('web');
    }
    /** The optional numeric bridge, resolved at call time (never injected). */
    get dataQuality() {
        return this.ctx.get('dataQuality');
    }
    /** Capture dependencies for the gather/capture paths. */
    captureDeps(session) {
        const llmProvider = session?.requestContext()?.provider;
        return {
            web: this.web,
            fetchTimeoutMs: this.config.fetchTimeoutMs,
            workspaceRoot: this.workspaceRootFor(session),
            maxEvidenceBytes: this.config.maxEvidenceBytes,
            ...(llmProvider === undefined ? {} : { llmProvider }),
        };
    }
    /**
     * Resolve the workspace root for one call. An explicit `workspaceRoot`
     * config wins; otherwise the host's session-scoped working directory is
     * used (on DSH Desktop that is the project, not the profile directory the
     * main process runs in); only then fall back to the launch cwd captured at
     * mount. A session bound to a remote execution host fails loudly instead of
     * silently using the local path.
     * @param session - the calling session, when the tool has one.
     * @returns an absolute workspace root.
     */
    workspaceRootFor(session) {
        let service;
        if (session !== undefined) {
            try {
                service = this.ctx.get('workingDirectory');
            }
            catch {
                service = undefined;
            }
            if (typeof service?.host === 'function') {
                let host;
                try {
                    host = service.host(session);
                }
                catch {
                    host = undefined;
                }
                if (host !== undefined) {
                    throw new ResearchReportError('REMOTE_HOST_UNSUPPORTED', `session ${String(session.id)} is bound to execution host "${host.id}"; dsh-research-report is local-only and does not write ledgers or reports on a remote host`);
                }
            }
        }
        if (this.config.workspaceRoot !== undefined)
            return this.config.workspaceRoot;
        if (session !== undefined && service !== undefined) {
            try {
                const directory = service.get(session);
                if (typeof directory === 'string' && directory !== '')
                    return directory;
            }
            catch {
                // A missing or throwing host service is a deployment fact: keep the
                // documented fallback instead of failing local evidence capture.
            }
        }
        return this.workspaceRoot;
    }
    /**
     * Resolve a configured ledger/report root against the calling session's
     * workspace root. Absolute configured roots stay absolute; relative roots
     * move with the session (and fall back to the launch cwd without a session).
     */
    resolveRootAt(spec, base) {
        return path.resolve(base, spec);
    }
    /** Resolve the ledger for one session, caching one instance per root. */
    ledgerFor(session) {
        const root = this.resolveRootAt(this.config.ledgerRootSpec, this.workspaceRootFor(session));
        let ledger = this.ledgers.get(root);
        if (ledger === undefined) {
            ledger = new EvidenceLedger(root);
            this.ledgers.set(root, ledger);
        }
        return ledger;
    }
    /** Resolve the report root for one session. */
    reportRootFor(session) {
        return this.resolveRootAt(this.config.reportRootSpec, this.workspaceRootFor(session));
    }
    /**
     * Scan the session's report root for sealed reports and return a newest-first
     * index. Corrupt or unreadable manifests become explicit problems instead of
     * failing the whole command; a missing report root is simply empty.
     * @param session - the calling session, when known.
     * @returns the index plus any manifest problems.
     */
    async scanSealedReports(session) {
        const reportRoot = this.reportRootFor(session);
        const reports = [];
        const problems = [];
        const statuses = ['verified', 'unverified', 'contradicted', 'insufficient', 'disproven'];
        const visit = async (directory, depth) => {
            let entries;
            try {
                entries = await readdir(directory, { withFileTypes: true });
            }
            catch (error) {
                if (error.code === 'ENOENT')
                    return;
                problems.push({ reportDir: directory, reason: error instanceof Error ? error.message : String(error) });
                return;
            }
            const manifestEntry = entries.find(entry => entry.name === 'manifest.json');
            if (manifestEntry !== undefined) {
                if (!manifestEntry.isFile()) {
                    problems.push({ reportDir: directory, reason: 'manifest.json is a symlink or non-regular file' });
                    return;
                }
                try {
                    const manifestText = await readFile(path.join(directory, 'manifest.json'), 'utf8');
                    const manifest = JSON.parse(manifestText);
                    if (manifest.schema !== MANIFEST_SCHEMA
                        || typeof manifest.topic !== 'string'
                        || typeof manifest.title !== 'string'
                        || typeof manifest.generatedAt !== 'string'
                        || !Array.isArray(manifest.evidence)
                        || !Array.isArray(manifest.claims)
                        || !Array.isArray(manifest.verdicts)) {
                        throw new Error('manifest.json does not carry the expected sealed-report shape');
                    }
                    const verdicts = {
                        verified: 0,
                        unverified: 0,
                        contradicted: 0,
                        insufficient: 0,
                        disproven: 0,
                    };
                    for (const verdict of manifest.verdicts) {
                        const status = verdict?.status;
                        if (status === undefined || !statuses.includes(status)) {
                            throw new Error(`manifest.json carries an unknown verdict status ${JSON.stringify(status)}`);
                        }
                        verdicts[status] += 1;
                    }
                    const bundledEvidenceFiles = Array.isArray(manifest.files)
                        ? manifest.files.filter(file => typeof file?.path === 'string' && file.path.startsWith('evidence/')).length
                        : 0;
                    reports.push({
                        reportDir: directory,
                        reportFile: path.join(directory, 'report.md'),
                        manifestFile: path.join(directory, 'manifest.json'),
                        sealHash: sha256Of(manifestText),
                        topic: manifest.topic,
                        title: manifest.title,
                        generatedAt: manifest.generatedAt,
                        evidenceCount: manifest.evidence.length,
                        claimCount: manifest.claims.length,
                        verdicts,
                        bundledEvidenceFiles,
                    });
                }
                catch (error) {
                    problems.push({ reportDir: directory, reason: error instanceof Error ? error.message : String(error) });
                }
                return;
            }
            if (depth >= 4)
                return;
            for (const entry of entries) {
                if (!entry.isDirectory())
                    continue;
                await visit(path.join(directory, entry.name), depth + 1);
            }
        };
        await visit(reportRoot, 0);
        reports.sort((left, right) => {
            const byTime = right.generatedAt.localeCompare(left.generatedAt);
            return byTime !== 0 ? byTime : left.reportDir.localeCompare(right.reportDir);
        });
        return { reportRoot, reports, problems };
    }
    /**
     * Resolve one session-event range through the optional `ctx.sessionQuery`
     * service into a deterministic text projection. Returns undefined when the
     * service is not mounted; throws when the range is invalid/empty, avoiding
     * silently storing an unverified anchor.
     */
    async resolveSessionProjection(ref) {
        const sessionQuery = this.ctx.get('sessionQuery');
        if (sessionQuery === undefined || typeof sessionQuery.readSession !== 'function')
            return undefined;
        let snapshot;
        try {
            snapshot = await sessionQuery.readSession(ref.sessionId);
        }
        catch (error) {
            throw new ResearchReportError('SESSION_NOT_FOUND', `session ${ref.sessionId} could not be read: ${error instanceof Error ? error.message : String(error)}`);
        }
        const events = Array.isArray(snapshot.events) ? snapshot.events : [];
        const { start, end } = ref.eventRange;
        if (!events.some(event => event.seq === start) || !events.some(event => event.seq === end)) {
            throw new ResearchReportError('INVALID_SESSION_REF', `session ${ref.sessionId} does not contain both endpoint events for range [${start}-${end}]`);
        }
        const selected = events.filter(event => event.seq >= start && event.seq <= end);
        const content = projectSessionEvents(selected);
        if (content.trim() === '') {
            throw new ResearchReportError('INVALID_SESSION_REF', `session ${ref.sessionId} range [${start}-${end}] contains no semantic text`);
        }
        return { content, version: SESSION_PROJECTION_VERSION };
    }
    /**
     * Read one original source file from the session workspace for preservation
     * in the ledger's binary CAS. The path is confined by the same realpath
     * guard as text workspace capture, and the configured size cap is checked
     * before the file is loaded.
     */
    async readSourceFile(sourceFile, session) {
        if (typeof sourceFile !== 'string' || sourceFile.trim() === '') {
            throw new ResearchReportError('SOURCE_FILE_UNREADABLE', 'sourceFile must be a non-empty workspace-relative path');
        }
        const workspaceRoot = this.workspaceRootFor(session);
        let absolute;
        try {
            absolute = resolveWorkspacePath(workspaceRoot, sourceFile);
        }
        catch (error) {
            const code = error.code;
            if (code === 'ORIGIN_OUTSIDE_WORKSPACE') {
                throw new ResearchReportError('SOURCE_FILE_OUTSIDE_WORKSPACE', `sourceFile ${JSON.stringify(sourceFile)} resolves outside the session workspace`);
            }
            throw new ResearchReportError('SOURCE_FILE_UNREADABLE', `cannot resolve sourceFile ${JSON.stringify(sourceFile)}: ${error instanceof Error ? error.message : String(error)}`);
        }
        try {
            const info = await stat(absolute);
            if (!info.isFile())
                throw new Error('not a regular file');
            if (info.size > this.config.maxSourceFileBytes) {
                throw new ResearchReportError('SOURCE_FILE_TOO_LARGE', `sourceFile ${JSON.stringify(sourceFile)} is ${info.size} bytes, above maxSourceFileBytes ${this.config.maxSourceFileBytes}`);
            }
        }
        catch (error) {
            if (error instanceof ResearchReportError)
                throw error;
            throw new ResearchReportError('SOURCE_FILE_UNREADABLE', `cannot read sourceFile ${JSON.stringify(sourceFile)}: ${error instanceof Error ? error.message : String(error)}`);
        }
        let bytes;
        try {
            bytes = await readFile(absolute);
        }
        catch (error) {
            throw new ResearchReportError('SOURCE_FILE_UNREADABLE', `cannot read sourceFile ${JSON.stringify(sourceFile)}: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (bytes.byteLength > this.config.maxSourceFileBytes) {
            throw new ResearchReportError('SOURCE_FILE_TOO_LARGE', `sourceFile ${JSON.stringify(sourceFile)} is ${bytes.byteLength} bytes, above maxSourceFileBytes ${this.config.maxSourceFileBytes}`);
        }
        return {
            bytes,
            metadata: {
                path: toWorkspaceRelative(workspaceRoot, absolute),
                sha256: sha256OfBytes(bytes),
                bytes: bytes.byteLength,
                ...(mediaTypeOfPath(absolute) === undefined ? {} : { mediaType: mediaTypeOfPath(absolute) }),
            },
        };
    }
    /**
     * Sign one manifest with the configured Ed25519 key, if external signing is
     * enabled. The key is read only for this operation; no private key material
     * enters the report directory. A configured key that cannot be read or used
     * fails the seal before any report directory is created.
     */
    async signReportManifest(manifestText) {
        const keyPath = this.config.signingKeyPath;
        if (keyPath === undefined)
            return undefined;
        let pem;
        try {
            pem = await readFile(keyPath, 'utf8');
        }
        catch (error) {
            throw new ResearchReportError('SIGNING_FAILED', `cannot read signing key ${keyPath}: ${error instanceof Error ? error.message : String(error)}`);
        }
        try {
            return signManifestText(manifestText, pem).text;
        }
        catch (error) {
            throw new ResearchReportError('SIGNING_FAILED', `cannot sign manifest.json with ${keyPath}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Register one evidence snapshot. Over-size content is refused loudly;
     * same-content registrations dedupe. DOI-typed origins are validated
     * deterministically (zero network) and, when `requireJournalMetadata` is on,
     * must carry journal + year.
     * @param input - the snapshot and its provenance.
     * @param session - the owning session (audit event), when known.
     * @returns the durable record and whether this call created it.
    */
    async addEvidence(input, session) {
        const ledger = this.ledgerFor(session);
        let content = input.content;
        let originVerified = input.originVerified === true;
        let sessionRefVerified = input.sessionRefVerified === true;
        let sessionProjectionVersion = input.sessionProjectionVersion;
        if (input.sessionRef !== undefined) {
            validateSessionRef(input.sessionRef);
            const resolved = await this.resolveSessionProjection(input.sessionRef);
            if (resolved !== undefined) {
                if (content === undefined) {
                    content = resolved.content;
                    originVerified = true;
                    sessionRefVerified = true;
                }
                else if (resolved.content.includes(content)) {
                    sessionRefVerified = true;
                }
                else {
                    throw new ResearchReportError('SESSION_REF_MISMATCH', `inline content is not a verbatim substring of session ${input.sessionRef.sessionId} range [${input.sessionRef.eventRange.start}-${input.sessionRef.eventRange.end}]`);
                }
                sessionProjectionVersion = resolved.version;
            }
            else if (content === undefined) {
                throw new ResearchReportError('SESSION_QUERY_UNAVAILABLE', 'sessionRef requires inline content because ctx.sessionQuery is not mounted');
            }
        }
        if (content === undefined) {
            if (input.sourceFile !== undefined) {
                throw new ResearchReportError('SOURCE_TEXT_REQUIRED', 'sourceFile requires a text projection in `content` (or an auto-captured session projection); a binary source without text evidence fails closed');
            }
            throw new ResearchReportError('MISSING_CONTENT', 'evidence content is required when no sessionRef can capture it');
        }
        const bytes = Buffer.byteLength(content, 'utf8');
        if (bytes > this.config.maxEvidenceBytes) {
            throw new ResearchReportError('EVIDENCE_TOO_LARGE', `evidence content is ${bytes} bytes, above the configured maxEvidenceBytes ${this.config.maxEvidenceBytes}`);
        }
        if (isDoiOrigin(input.origin)) {
            const validation = validateDoi(input.origin);
            if (!validation.valid) {
                throw new ResearchReportError('INVALID_DOI', `invalid DOI: ${validation.reason}`);
            }
            if (this.config.requireJournalMetadata && (input.journal === undefined || input.journal.trim() === '' || input.year === undefined || input.year.trim() === '')) {
                throw new ResearchReportError('MISSING_JOURNAL_METADATA', `DOI evidence "${input.origin}" requires a journal name and publication year (requireJournalMetadata is enabled)`);
            }
        }
        let sourceFileMetadata;
        if (input.sourceFile !== undefined) {
            const source = await this.readSourceFile(input.sourceFile, session);
            try {
                const blobHash = await ledger.putBlob(source.bytes);
                if (blobHash !== source.metadata.sha256) {
                    throw new LedgerError('IO', `source blob address ${blobHash} did not match the source bytes hash ${source.metadata.sha256}`);
                }
            }
            catch (error) {
                if (error instanceof LedgerError)
                    throw new ResearchReportError('LEDGER', error.message);
                throw error;
            }
            sourceFileMetadata = source.metadata;
        }
        const capturedAt = input.capturedAt ?? new Date().toISOString();
        let outcome;
        try {
            outcome = await ledger.putEvidence({
                ...(input.id === undefined ? {} : { id: input.id }),
                title: input.title,
                origin: input.origin,
                content,
                capturedAt,
                originVerified,
                ...(input.requestedOrigin === undefined ? {} : { requestedOrigin: input.requestedOrigin }),
                ...(input.originStatus === undefined ? {} : { originStatus: input.originStatus }),
                ...(input.originTruncated === true ? { originTruncated: true } : {}),
                ...(input.originContentKind === undefined ? {} : { originContentKind: input.originContentKind }),
                ...(input.journal === undefined ? {} : { journal: input.journal }),
                ...(input.year === undefined ? {} : { year: input.year }),
                ...(input.sessionRef === undefined ? {} : { sessionRef: input.sessionRef }),
                ...(sessionRefVerified ? { sessionRefVerified: true } : {}),
                ...(sessionProjectionVersion === undefined ? {} : { sessionProjectionVersion }),
                ...(sourceFileMetadata === undefined ? {} : { sourceFile: sourceFileMetadata }),
            });
        }
        catch (error) {
            if (error instanceof LedgerError)
                throw new ResearchReportError('LEDGER', error.message);
            throw error;
        }
        const record = evidenceRecordOf(outcome.record);
        appendAudit(session, 'research-report/evidence', () => {
            session?.append('research-report/evidence', {
                id: record.id,
                hash: record.hash,
                origin: record.origin,
                title: record.title,
                capturedAt: record.capturedAt,
                bytes: record.bytes,
                deduplicated: !outcome.created,
            });
        });
        return { record, deduplicated: !outcome.created };
    }
    /**
     * Capture one origin (URL via ctx.web, workspace path via fs) and register
     * it. Provider-internal helper for the tools layer.
     * @param origin - URL or workspace path.
     * @param title - display title (defaults to the origin).
     * @param signal - caller cancellation.
     * @param session - the owning session (audit event), when known.
     * @returns the durable record and whether this call created it.
     */
    async captureAndRegister(origin, title, signal, session) {
        // DOI evidence is validated offline; it is never fetched. A DOI origin
        // without inline content is refused instead of hitting the network seam.
        if (isDoiOrigin(origin)) {
            throw new ResearchReportError('INVALID_DOI', `DOI evidence requires inline content (zero-network DOI validation); pass content with the DOI as origin`);
        }
        const snapshot = await captureSnapshot(this.captureDeps(session), origin, signal);
        return this.addEvidence({
            title: title ?? snapshot.origin,
            origin: snapshot.origin,
            content: snapshot.content,
            originVerified: true,
            ...(snapshot.requestedOrigin === undefined ? {} : { requestedOrigin: snapshot.requestedOrigin }),
            ...(snapshot.statusCode === undefined ? {} : { originStatus: snapshot.statusCode }),
            ...(snapshot.truncated === true ? { originTruncated: true } : {}),
            ...(snapshot.contentKind === undefined ? {} : { originContentKind: snapshot.contentKind }),
        }, session);
    }
    /**
     * Run one topic gather: search + snapshot capture + registration. Never
     * auto-assembles; uncaptured sources land in the gap list.
     * @param topic - the research topic.
     * @param depth - quick | standard | deep.
     * @param signal - caller cancellation.
     * @param session - the owning session (audit events), when known.
     * @returns candidates plus gaps.
     */
    async gather(topic, depth, signal, session) {
        return gatherCandidates(this.captureDeps(session), topic, depth, signal, async (input) => {
            const { record } = await this.addEvidence({ ...input, originVerified: true }, session);
            return record;
        });
    }
    /**
     * Verify one registered claim against its bound snapshots: integrity first
     * (tampered/missing ⇒ contradicted), then the byte-level check, then the
     * optional numeric bridge. The verdict is written back to the ledger.
     * @param claimId - the claim to verify.
     * @param session - the owning session (audit event), when known.
     * @returns the fresh verdict.
     */
    async verifyClaim(claimId, session) {
        const ledger = this.ledgerFor(session);
        const claim = await ledger.getClaim(claimId);
        if (claim === undefined) {
            throw new ResearchReportError('CLAIM_UNKNOWN', `unknown claim id "${claimId}"`);
        }
        const verdict = await this.verifyRegistration(claim, session);
        await ledger.recordVerdict({
            claimId,
            ...verdictFields(verdict),
        }, new Date().toISOString());
        appendAudit(session, 'research-report/verify', () => {
            session?.append('research-report/verify', {
                claimId,
                status: verdict.status,
                ...(verdict.note === undefined ? {} : { note: verdict.note }),
                evidenceIds: claim.evidenceIds,
            });
        });
        return verdict;
    }
    /** Compute the verdict for one claim registration (no writeback). */
    async verifyRegistration(claim, session) {
        const ledger = this.ledgerFor(session);
        const contents = [];
        const broken = [];
        const sessionAnchored = [];
        const truncated = [];
        const originUnverifiedIds = [];
        for (const evidenceId of claim.evidenceIds) {
            const record = await ledger.getEvidence(evidenceId);
            if (record?.sessionRef !== undefined && record.sessionRefVerified !== true) {
                sessionAnchored.push(`${evidenceId} → session ${record.sessionRef.sessionId} [${record.sessionRef.eventRange.start}-${record.sessionRef.eventRange.end}]`);
            }
            if (record?.originTruncated === true && !truncated.includes(evidenceId)) {
                truncated.push(evidenceId);
            }
            if (record !== undefined && record.originVerified !== true && !originUnverifiedIds.includes(evidenceId)) {
                originUnverifiedIds.push(evidenceId);
            }
            const read = await ledger.readContent(evidenceId);
            if (read === undefined) {
                broken.push(`${evidenceId} (not in the ledger)`);
                continue;
            }
            if (read.integrity !== 'ok') {
                broken.push(`${evidenceId} (${read.integrity}: object bytes no longer match the indexed hash)`);
                continue;
            }
            contents.push(read.content);
        }
        let byte;
        if (broken.length > 0) {
            byte = {
                status: 'contradicted',
                note: `bound evidence failed the integrity check: ${broken.join('; ')}`,
                missing: [],
                contradictions: broken,
            };
        }
        else if (sessionAnchored.length > 0) {
            byte = {
                status: 'unverified',
                note: `会话锚定证据需人工回查会话日志 (session-anchored evidence requires manual session-log review): ${sessionAnchored.join('; ')}`,
                missing: [],
                contradictions: [],
            };
        }
        else {
            byte = verifyClaimText(claim.text, contents);
            if (claim.structure !== undefined) {
                byte = combineStructureOutcome(byte, verifyClaimStructure(claim.structure, claim.text, contents));
            }
        }
        let bridge;
        if (claim.dataset !== undefined && claim.citations !== undefined && claim.citations.length > 0) {
            const dataQuality = this.dataQuality;
            if (dataQuality === undefined) {
                bridge = {
                    status: 'unverified',
                    note: 'numeric dataset citations not cross-checked: ctx.dataQuality is not mounted (dsh-data-quality absent); byte-level check only',
                };
            }
            else {
                try {
                    const request = { dataset: claim.dataset, citations: claim.citations };
                    bridge = mapBridgeResults(typeof dataQuality.verifyCitationsIn === 'function'
                        ? await dataQuality.verifyCitationsIn(this.workspaceRootFor(session), request)
                        : await dataQuality.verifyCitations(request));
                }
                catch (error) {
                    bridge = {
                        status: 'unverified',
                        note: `numeric dataset bridge failed: ${error instanceof Error ? error.message : String(error)}`,
                    };
                }
            }
        }
        const combined = combineOutcomes(byte, bridge);
        const provenanceNote = originUnverifiedIds.length === 0
            ? ''
            : ` | origin unverified: ${originUnverifiedIds.join(', ')} (content supplied by the caller; the ledger proves these bytes are unchanged, not that they came from the stated origin)`;
        const truncationNote = truncated.length === 0
            ? ''
            : ` | evidence snapshot truncated by the fetch provider: ${truncated.join(', ')} (claims were checked against the stored partial bytes)`;
        return {
            claimId: claim.id,
            status: combined.status,
            note: `${combined.note}${provenanceNote}${truncationNote}`,
            ...(originUnverifiedIds.length === 0
                ? {}
                : { originUnverified: true, originUnverifiedEvidenceIds: originUnverifiedIds }),
        };
    }
    /**
     * Assemble and seal one report over the frozen cross-plugin surface. The
     * three-state verdict vocabulary is preserved for sibling plugins: an
     * `insufficient` claim folds to `unverified` here (the richer verdict stays
     * in the manifest and the in-package detail result).
     * @param request - the frozen assemble request.
     * @param context - optional assemble context (owning session for events).
     * @returns the sealed directory, the seal hash, and the three-state verdicts.
     */
    async assemble(request, context) {
        const detail = await this.assembleDetailed(request, context);
        return {
            reportDir: detail.reportDir,
            sealHash: detail.sealHash,
            verdicts: detail.verdicts.map(projectFrozenVerdict),
        };
    }
    /**
     * Assemble and seal one report with the full in-package result. Before
     * delivery every bound claim is re-audited offline against the current
     * snapshot bytes (same byte-level + numeric-bridge mechanism as `verifyClaim`),
     * the re-audit is journaled to `verification.jsonl`, falsified claims are
     * journaled to `disconfirmation.jsonl`, and a claim whose stored verdict was
     * `verified` but whose re-audit no longer confirms is marked `contradicted`
     * (drift) and counted in the report summary.
     * @param request - the frozen assemble request.
     * @param context - optional assemble context (owning session for events).
     * @returns the sealed directory, the seal hash, the full verdicts, and the drift count.
     */
    async assembleDetailed(request, context, options = {}) {
        validateAssembleRequest(request, this.config);
        const session = context?.session;
        const ledger = this.ledgerFor(session);
        const abortIfCancelled = () => {
            if (options.signal?.aborted === true)
                throw new Error('report assembly cancelled');
        };
        abortIfCancelled();
        // Evidence: the ledger is authoritative and immutable. New ids register;
        // an existing id whose incoming content still matches the index is a
        // no-op; a mismatch against an INTACT object is a loud conflict, while a
        // mismatch explained by tampering flows into verification (contradicted).
        const records = [];
        for (const item of request.evidence) {
            const existing = await ledger.getEvidence(item.id);
            if (existing === undefined) {
                const added = await this.addEvidence({ id: item.id, title: item.title, origin: item.origin, content: item.content, capturedAt: item.capturedAt }, context?.session);
                records.push(added.record);
                continue;
            }
            const incomingHash = sha256Of(item.content);
            if (incomingHash !== existing.hash) {
                const stored = await ledger.readContent(item.id);
                if (stored !== undefined && stored.integrity === 'ok') {
                    throw new ResearchReportError('LEDGER', `evidence id "${item.id}" is already registered with different content; snapshots are immutable — choose a new id`);
                }
                // Tampered/missing object: verification over the current bytes will
                // produce the contradicted verdict; the index keeps the original hash.
            }
            records.push(evidenceRecordOf(existing));
        }
        abortIfCancelled();
        await ledger.registerClaims(request.claims.map(claim => {
            const registration = claim;
            return {
                id: registration.id,
                text: registration.text,
                evidenceIds: registration.evidenceIds,
                ...(registration.dataset === undefined ? {} : { dataset: registration.dataset }),
                ...(registration.citations === undefined ? {} : { citations: registration.citations }),
                ...(registration.structure === undefined ? {} : { structure: registration.structure }),
            };
        }), new Date().toISOString());
        const generatedAt = new Date().toISOString();
        const evidenceHashById = new Map(records.map(record => [record.id, record.hash]));
        const evidenceRecordById = new Map(records.map(record => [record.id, record]));
        const requestClaimById = new Map(request.claims.map(claim => [claim.id, claim]));
        const priorByClaim = await ledger.latestVerdicts();
        const priorDisproofs = await ledger.latestDisproofs();
        const verdicts = [];
        const verificationEntries = [];
        const driftedClaims = [];
        let driftCount = 0;
        for (const claim of request.claims) {
            abortIfCancelled();
            const registration = await ledger.getClaim(claim.id);
            if (registration === undefined) {
                throw new ResearchReportError('CLAIM_UNKNOWN', `unknown claim id "${claim.id}"`);
            }
            const claimHash = sha256Of(registration.text);
            const evidenceHashes = claim.evidenceIds.map(id => evidenceHashById.get(id));
            const sessionRefs = claim.evidenceIds
                .map(id => evidenceRecordById.get(id))
                .filter((record) => record !== undefined && record.sessionRef !== undefined)
                .map(record => ({ evidenceId: record.id, sessionId: record.sessionRef.sessionId, eventRange: record.sessionRef.eventRange }));
            const fresh = await this.verifyRegistration(registration, session);
            const prior = priorByClaim.get(claim.id);
            const drifted = prior !== undefined && prior.status === 'verified' && fresh.status !== 'verified';
            const priorDisproof = priorDisproofs.get(claimHash);
            const provenance = fresh.originUnverified === true
                ? {
                    originUnverified: true,
                    ...(fresh.originUnverifiedEvidenceIds === undefined
                        ? {}
                        : { originUnverifiedEvidenceIds: fresh.originUnverifiedEvidenceIds }),
                }
                : {};
            // Negative knowledge: the same claim text was previously disproven and
            // its bound evidence has not changed — block re-reporting it as verified.
            let final;
            if (priorDisproof !== undefined && sameEvidenceSet(priorDisproof.evidenceHashes, evidenceHashes) && fresh.status === 'verified') {
                final = {
                    claimId: claim.id,
                    status: 'disproven',
                    note: `previously disproven against unchanged evidence: ${priorDisproof.note}`,
                    ...provenance,
                };
            }
            else if (drifted) {
                final = {
                    claimId: claim.id,
                    status: 'contradicted',
                    note: `drift from prior verified verdict: ${fresh.note}`,
                    ...provenance,
                };
            }
            else {
                final = fresh;
            }
            if (drifted) {
                driftCount += 1;
                driftedClaims.push(claim.id);
            }
            await ledger.recordVerdict({ claimId: final.claimId, ...verdictFields(final) }, generatedAt);
            appendAudit(context?.session, 'research-report/verify', () => {
                context?.session?.append('research-report/verify', {
                    claimId: final.claimId,
                    status: final.status,
                    ...(final.note === undefined ? {} : { note: final.note }),
                    evidenceIds: registration.evidenceIds,
                });
            });
            verdicts.push(final);
            verificationEntries.push({
                claimId: claim.id,
                claimHash,
                evidenceHashes,
                at: generatedAt,
                status: fresh.status,
                priorStatus: prior?.status ?? null,
                drifted,
                ...(sessionRefs.length === 0 ? {} : { sessionRefs }),
                ...provenance,
            });
            // Record negative knowledge whenever the re-audit explicitly falsifies
            // the claim against its evidence content.
            if (fresh.status === 'disproven') {
                await ledger.recordDisproof({
                    claimHash,
                    claimId: claim.id,
                    text: registration.text,
                    evidenceHashes: [...evidenceHashes].sort(),
                    note: fresh.note ?? 'disproven',
                }, generatedAt);
            }
        }
        const disconfirmationEntries = verdicts
            .filter(verdict => verdict.status === 'contradicted' || verdict.status === 'disproven')
            .map(verdict => {
            const claim = requestClaimById.get(verdict.claimId);
            return {
                claimId: verdict.claimId,
                claimHash: sha256Of(claim.text),
                evidenceIds: claim.evidenceIds,
                evidenceHashes: claim.evidenceIds.map(id => evidenceHashById.get(id)),
                at: generatedAt,
                status: verdict.status === 'disproven' ? 'disproven' : 'contradicted',
                note: verdict.note ?? '',
            };
        });
        // Pre-seal interception: hard re-audit signals block delivery. No tunable —
        // tampering, regression, or an un-journalable audit is never silently sealed.
        const blockedReasons = [];
        if (driftedClaims.length > 0) {
            blockedReasons.push(`verdict drift: ${driftedClaims.map(id => `claim "${id}"`).join(', ')} regressed from a prior verified verdict`);
        }
        const integrityFailures = [];
        const evidenceContentByHash = new Map();
        for (const record of records) {
            const read = await ledger.readContent(record.id);
            if (read !== undefined && read.integrity !== 'ok') {
                integrityFailures.push(`evidence "${record.id}" is ${read.integrity}`);
            }
            else if (read !== undefined) {
                evidenceContentByHash.set(record.hash, read.content);
            }
        }
        if (integrityFailures.length > 0) {
            blockedReasons.push(`bound evidence integrity failure: ${integrityFailures.join('; ')}`);
        }
        const verificationText = serializeJournalOrThrow(() => serializeVerificationJournal(verificationEntries), 'verification journal', blockedReasons);
        const disconfirmationText = serializeJournalOrThrow(() => serializeDisconfirmationJournal(disconfirmationEntries), 'disconfirmation journal', blockedReasons);
        if (blockedReasons.length > 0) {
            throw new SealBlockedError(blockedReasons);
        }
        const fingerprint = configFingerprint(this.config);
        const includeEvidence = this.config.includeEvidence === 'bound';
        const plan = {
            request,
            verdicts,
            evidence: records,
            generatedAt,
            fingerprint,
            pluginVersion: VERSION,
            driftCount,
            ...(includeEvidence && evidenceContentByHash.size > 0 ? { bundledEvidence: true } : {}),
            ...(verificationEntries.length === 0
                ? {}
                : { verification: { file: 'verification.jsonl', sha256: sha256Of(verificationText), entries: verificationEntries.length } }),
            ...(disconfirmationEntries.length === 0
                ? {}
                : { disconfirmation: { file: 'disconfirmation.jsonl', sha256: sha256Of(disconfirmationText), entries: disconfirmationEntries.length } }),
        };
        const reportText = renderReportMarkdown(plan);
        const sealedFiles = [
            { path: 'report.md', sha256: sha256Of(reportText), bytes: Buffer.byteLength(reportText, 'utf8') },
            { path: 'verification.jsonl', sha256: sha256Of(verificationText), bytes: Buffer.byteLength(verificationText, 'utf8') },
            { path: 'disconfirmation.jsonl', sha256: sha256Of(disconfirmationText), bytes: Buffer.byteLength(disconfirmationText, 'utf8') },
        ];
        const evidenceHashes = includeEvidence ? [...evidenceContentByHash.keys()].sort() : [];
        for (const hash of evidenceHashes) {
            const content = evidenceContentByHash.get(hash);
            if (content === undefined)
                throw new ResearchReportError('LEDGER', `bound evidence object ${hash} disappeared before bundling`);
            sealedFiles.push({ path: `evidence/${hash}`, sha256: hash, bytes: Buffer.byteLength(content, 'utf8') });
        }
        const bundleBytes = sealedFiles.reduce((total, file) => total + file.bytes, 0);
        if (bundleBytes > this.config.maxBundleBytes) {
            throw new SealBlockedError([
                `sealed file bundle is ${bundleBytes} bytes, above maxBundleBytes ${this.config.maxBundleBytes}`,
            ]);
        }
        const manifestText = serializeManifest(buildManifest(plan, sha256Of(reportText), sealedFiles));
        const sealHash = sha256Of(manifestText);
        const signatureText = await this.signReportManifest(manifestText);
        abortIfCancelled();
        const reportDir = await this.freshReportDir(request.topic, new Date(generatedAt), session);
        await writeFile(path.join(reportDir, 'report.md'), reportText, 'utf8');
        await writeFile(path.join(reportDir, 'verification.jsonl'), verificationText, 'utf8');
        await writeFile(path.join(reportDir, 'disconfirmation.jsonl'), disconfirmationText, 'utf8');
        if (evidenceHashes.length > 0) {
            await mkdir(path.join(reportDir, 'evidence'), { recursive: true });
            for (const hash of evidenceHashes) {
                await writeFile(path.join(reportDir, 'evidence', hash), evidenceContentByHash.get(hash), 'utf8');
            }
        }
        await writeFile(path.join(reportDir, 'manifest.json'), manifestText, 'utf8');
        if (signatureText !== undefined) {
            await writeFile(path.join(reportDir, 'signature.json'), signatureText, 'utf8');
        }
        try {
            ;
            this.ctx.emit?.('research-report/after-seal', {
                topic: request.topic,
                reportDir,
                sealHash,
                reportPath: path.join(reportDir, 'report.md'),
                manifestPath: path.join(reportDir, 'manifest.json'),
                signed: signatureText !== undefined,
                evidenceCount: evidenceHashes.length,
            });
        }
        catch {
            // Seal is already durable; listener errors must never break report assembly.
        }
        // Read-only verifier: the deterministic machine check always runs and is
        // written first; the optional job re-runs that same deterministic check.
        // The seal is already durable here, so a verifier failure must not turn a
        // successful seal into a tool error (issue #11) — record the failure in the
        // note.
        const notePath = path.join(reportDir, 'verifier-note.md');
        let machineCheck;
        let verifierStatus;
        try {
            const machineResult = await this.verifySealedReport(reportDir, sealHash, session);
            machineCheck = renderMachineCheckMarkdown(machineResult);
            verifierStatus = this.spawnVerifier(reportDir, sealHash, notePath, ledger);
        }
        catch (error) {
            machineCheck = `**Verifier failed after the seal was written.** ${error instanceof Error ? error.message : String(error)}`;
            verifierStatus = 'skipped: machine verifier failed';
        }
        const verifierNote = [
            '# Verifier note',
            '',
            '## Machine check (deterministic)',
            '',
            machineCheck,
            '',
            '## Deterministic re-verification (read-only)',
            '',
            verifierStatus,
            '',
        ].join('\n');
        await writeFile(notePath, verifierNote, 'utf8');
        let advisoryFile;
        if (this.config.advisoryEnabled) {
            try {
                advisoryFile = await this.scheduleAdvisoryReview({
                    reportDir,
                    sealHash,
                    reportText,
                    request,
                    verdicts,
                    ...(session === undefined ? {} : { session }),
                });
            }
            catch (error) {
                advisoryFile = undefined;
                await appendFile(notePath, `\n## Advisory review (non-authoritative)\n\nadvisory scheduling failed: ${error instanceof Error ? error.message : String(error)}\n`, 'utf8').catch(() => undefined);
            }
            if (advisoryFile !== undefined) {
                await appendFile(notePath, '\n## Advisory review (non-authoritative)\n\nAdvisory model output, when present, is in advisory-review.json. It is not part of the seal and cannot change a recorded verdict.\n', 'utf8').catch(() => undefined);
            }
        }
        appendAudit(context?.session, 'research-report/seal', () => {
            context?.session?.append('research-report/seal', {
                reportDir,
                sealHash,
                topic: request.topic,
                title: request.title,
                verdicts,
            });
        });
        return {
            reportDir,
            sealHash,
            verdicts,
            driftCount,
            truncatedEvidenceCount: records.filter(record => record.originTruncated === true).length,
            bundledEvidenceCount: evidenceHashes.length,
            ...(signatureText === undefined ? {} : { signatureFile: path.join(reportDir, 'signature.json') }),
            ...(advisoryFile === undefined ? {} : { advisoryFile }),
        };
    }
    /**
     * Spawn the optional read-only verifier job over `ctx.jobs`; return the
     * re-verification status line written into `verifier-note.md`. Without a jobs
     * seam the re-verification is skipped gracefully (the machine check still
     * ran).
     * @param reportDir - the sealed report directory.
     * @param expectedSealHash - the seal hash to recompute against.
     * @param notePath - the `verifier-note.md` path the job appends to.
     * @returns the status line.
     */
    spawnVerifier(reportDir, expectedSealHash, notePath, ledger) {
        const jobs = this.ctx.get('jobs');
        if (jobs === undefined) {
            return 'verifier: skipped (jobs unavailable)';
        }
        const jobId = jobs.start({
            kind: 'research-report-verify',
            label: `verify sealed report: ${reportDir}`,
            run: (job) => startVerifierJob(job, () => this.verifySealedReportWithLedger(reportDir, expectedSealHash, ledger), notePath),
        });
        return `read-only verifier job ${jobId} started (repeats the deterministic machine check)`;
    }
    /**
     * Optionally start one non-authoritative advisory model job after sealing.
     * Routing is captured now (never a global default); any missing route,
     * service, or job seam produces an explicit skipped advisory file. Failure
     * to schedule never undoes the already-durable seal.
     */
    async scheduleAdvisoryReview(input) {
        if (!this.config.advisoryEnabled)
            return undefined;
        const advisoryPath = path.join(input.reportDir, ADVISORY_FILE);
        const writeSkipped = async (code, message, route) => {
            const review = {
                schema: ADVISORY_SCHEMA,
                layer: 'advisory',
                authority: 'non-authoritative-model-opinion',
                reportDir: input.reportDir,
                sealHash: input.sealHash,
                generatedAt: new Date().toISOString(),
                trigger: 'post-seal-job',
                status: 'skipped',
                ...(route === undefined ? {} : { model: { provider: route.provider, model: route.model } }),
                error: { code, message },
            };
            try {
                await writeAdvisoryFile(input.reportDir, review);
                return advisoryPath;
            }
            catch {
                return undefined;
            }
        };
        if (input.session === undefined) {
            return writeSkipped('NO_SESSION', 'advisory review requires an owning session to capture a model route');
        }
        const session = input.session;
        const route = resolveAdvisoryRoute(this.ctx, session);
        if (route === undefined) {
            return writeSkipped('NO_MODEL_ROUTE', 'no session header or agent model route could be captured; advisory review skipped');
        }
        if (this.ctx.get('llm') === undefined) {
            return writeSkipped('LLM_UNAVAILABLE', 'ctx.llm is not mounted; advisory review skipped', route);
        }
        const jobs = this.ctx.get('jobs');
        if (jobs === undefined) {
            return writeSkipped('JOBS_UNAVAILABLE', 'ctx.jobs is not mounted; advisory review skipped', route);
        }
        const verdictById = new Map(input.verdicts.map(verdict => [verdict.claimId, verdict]));
        const claims = input.request.claims.map(claim => {
            const verdict = verdictById.get(claim.id);
            return {
                id: claim.id,
                text: claim.text,
                status: verdict?.status ?? 'unverified',
                ...(verdict?.note === undefined ? {} : { note: verdict.note }),
            };
        });
        const prompt = buildAdvisoryPrompt({
            reportText: input.reportText,
            sealHash: input.sealHash,
            claims,
            maxInputBytes: this.config.advisoryMaxInputBytes,
        });
        const inputSummary = { bytes: prompt.bytes, truncated: prompt.truncated, promptSha256: prompt.promptSha256 };
        try {
            jobs.start({
                kind: 'research-report-advisory',
                label: `advisory review: ${input.reportDir}`,
                run: (job) => startAdvisoryJob(job, {
                    ctx: this.ctx,
                    reportDir: input.reportDir,
                    sealHash: input.sealHash,
                    route,
                    prompt,
                    inputSummary,
                    sessionId: String(session.id),
                    timeoutMs: this.config.advisoryTimeoutMs,
                    maxOutputTokens: this.config.advisoryMaxOutputTokens,
                }),
            });
            return advisoryPath;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            const review = {
                schema: ADVISORY_SCHEMA,
                layer: 'advisory',
                authority: 'non-authoritative-model-opinion',
                reportDir: input.reportDir,
                sealHash: input.sealHash,
                generatedAt: new Date().toISOString(),
                trigger: 'post-seal-job',
                status: 'failed',
                model: { provider: route.provider, model: route.model },
                input: inputSummary,
                error: { code: 'JOB_START_FAILED', message },
            };
            try {
                await writeAdvisoryFile(input.reportDir, review);
                return advisoryPath;
            }
            catch {
                return undefined;
            }
        }
    }
    /**
     * Deterministically verify a sealed report directory: recompute the seal and
     * audit hashes and re-run the byte-level + integrity claim check. Zero
     * network, zero model — the fallback that always runs at seal time.
     * @param reportDir - the sealed report directory.
     * @param expectedSealHash - the seal hash returned at assemble time.
     * @returns the verification result.
     */
    async verifySealedReport(reportDir, expectedSealHash, session) {
        return this.verifySealedReportWithLedger(reportDir, expectedSealHash, this.ledgerFor(session));
    }
    /** Deterministic verifier over one sealed report with an explicit ledger. */
    async verifySealedReportWithLedger(reportDir, expectedSealHash, ledger) {
        return runSealedVerification(reportDir, expectedSealHash, {
            readFile: (file) => readFile(file, 'utf8'),
            readEvidenceContent: (id) => ledger.readContent(id),
            listFiles: listReportFiles,
            readSourceBlob: (hash) => ledger.readBlob(hash),
        });
    }
    /** Allocate the next versioned report directory for one topic (UTC clock). */
    async freshReportDir(topic, at, session) {
        const base = path.join(this.reportRootFor(session), slugify(topic));
        await mkdir(base, { recursive: true });
        const stamp = versionIdOf(at);
        for (let suffix = 0;; suffix++) {
            const candidate = path.join(base, suffix === 0 ? stamp : `${stamp}-${suffix + 1}`);
            try {
                await mkdir(candidate);
                return candidate;
            }
            catch (error) {
                if (error.code !== 'EEXIST')
                    throw error;
            }
        }
    }
    /**
     * Read one evidence item (re-hashed on read).
     * @param evidenceId - the ledger id.
     * @returns the view, or undefined when unknown.
     */
    async getEvidence(evidenceId, session) {
        const ledger = this.ledgerFor(session);
        const record = await ledger.getEvidence(evidenceId);
        if (record === undefined)
            return undefined;
        const read = await ledger.readContent(evidenceId);
        const integrity = read === undefined ? 'missing' : read.integrity;
        return { ...evidenceRecordOf(record), integrity };
    }
    /**
     * Read one snapshot's bytes (re-hashed on read).
     * @param evidenceId - the ledger id.
     * @returns content plus integrity, or undefined when unknown.
     */
    async readEvidenceContent(evidenceId, session) {
        return this.ledgerFor(session).readContent(evidenceId);
    }
    /**
     * Read one claim with its latest verdict.
     * @param claimId - the claim id.
     * @returns the view, or undefined when unknown.
     */
    async getClaim(claimId, session) {
        const ledger = this.ledgerFor(session);
        const claim = await ledger.getClaim(claimId);
        if (claim === undefined)
            return undefined;
        const verdict = (await ledger.latestVerdicts()).get(claimId);
        return {
            id: claim.id,
            text: claim.text,
            evidenceIds: claim.evidenceIds,
            ...(claim.dataset === undefined ? {} : { dataset: claim.dataset }),
            ...(claim.structure === undefined ? {} : { structure: claim.structure }),
            ...(verdict === undefined
                ? {}
                : { verdict: storedVerdictOf(verdict) }),
        };
    }
    /**
     * List every registered evidence item (re-hashed on read).
     * @returns all evidence views in registration order.
     */
    async listEvidence(session) {
        const ledger = this.ledgerFor(session);
        const records = await ledger.listEvidence();
        const views = [];
        for (const record of records) {
            const read = await ledger.readContent(record.id);
            views.push({ ...evidenceRecordOf(record), integrity: read === undefined ? 'missing' : read.integrity });
        }
        return views;
    }
    /**
     * List every registered claim with its latest verdict.
     * @returns all claim views in registration order.
     */
    async listClaims(session) {
        const ledger = this.ledgerFor(session);
        const claims = await ledger.listClaims();
        const verdicts = await ledger.latestVerdicts();
        return claims.map(claim => {
            const verdict = verdicts.get(claim.id);
            return {
                id: claim.id,
                text: claim.text,
                evidenceIds: claim.evidenceIds,
                ...(claim.dataset === undefined ? {} : { dataset: claim.dataset }),
                ...(claim.structure === undefined ? {} : { structure: claim.structure }),
                ...(verdict === undefined
                    ? {}
                    : { verdict: storedVerdictOf(verdict) }),
            };
        });
    }
    /**
     * Aggregate ledger counts (evidence re-hashed for the tamper count).
     * @returns the summary.
     */
    async summarize(session) {
        const ledger = this.ledgerFor(session);
        const evidence = await this.listEvidence(session);
        const claims = await ledger.listClaims();
        const verdicts = await ledger.latestVerdicts();
        return {
            evidenceCount: evidence.length,
            claimCount: claims.length,
            verdictCount: verdicts.size,
            tamperedCount: evidence.filter(item => item.integrity !== 'ok').length,
        };
    }
}
//# sourceMappingURL=provider-local.js.map