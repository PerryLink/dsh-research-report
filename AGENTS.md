# AGENTS.md

Standalone DeepSeek Harness plugin repository (`dsh-research-report`). Development follows the dsh-plugin-guide skill and the official plugin contract; this file records repo-local decisions.

## Layout

- `src/index.ts` — function-plugin contract (`name`/`inject`/`Config`/`apply`; NO default export). Injects `tools` and `systemPrompt` only; `web`/`jobs`/`dataQuality`/`commands`/`sessionQuery`/`llm`/`workingDirectory`/`agents` are optional and resolved at call time (commands via optional child injection) so a composition without them still mounts (the affected paths fail loud or write an explicit skipped advisory/status file).
- `src/service.ts` — Service Definition: `ResearchReportService` (`ctx.researchReport`), the BYTE-FROZEN `assemble` contract block (sibling plugins consume it; `scripts/verify-frozen-contract.mjs` gates drift), the typed `research-report/*` session events (declared but not persisted by an out-of-tree host), and the job-kind merge (`research-report`, `research-report-verify`, `research-report-advisory`).
- `src/ledger.ts` — the content-addressed evidence ledger (pure Node, zero DSH imports): `objects/<sha256>` (text evidence), `blobs/<sha256>` (preserved source bytes), `index.jsonl`/`claims.jsonl`/`verdicts.jsonl`, dedupe, id-conflict refusal, read-time re-hash (`ok`/`tampered`/`missing`).
- `src/verify.ts` — the byte-level checker (number/quote literals must locate verbatim; presence-first, label-anchored contradiction when the claimed value is absent) plus the BYTE-FROZEN `CitationCheckRequest`/`CitationCheckResult` bridge types for the optional `ctx.dataQuality` consumption.
- `src/assemble.ts` — pure assembly: request validation (loud `RequestValidationError`, including structured-claim validation), `report.md` rendering with visible markers + inline claim/evidence references, deterministic `manifest.json` including the sealed-file list, seal = SHA-256 of the manifest bytes.
- `src/gather.ts` — capture (URL via `ctx.web`, workspace file via `node:fs` with an escape-refusing path guard) and the `gather` candidate round (never auto-assembles; uncaptured sources land in the gap list).
- `src/provider-local.ts` — the local Provider (`LocalResearchReportService`): policy caps, per-session root/cache resolution, ledger orchestration, verdict writeback, best-effort session-event append, seal directory allocation, file-list sealing, optional signing/advisory scheduling, and the report-root scan.
- `src/session-evidence.ts` — deterministic, versioned session-event text projection (`dsh-research-report/session-text@v1`) used for `sessionRef` evidence.
- `src/structured-claims.ts` — structured claim validation and literal/derived checks.
- `src/signature.ts` — detached Ed25519 signing/verification over exact manifest bytes (zero DSH imports; shared with the CLI).
- `src/advisory.ts` / `src/advisory-model.ts` — pure advisory prompt/parser/document plus the host one-shot `ctx.llm` call. Advisory is never part of the seal or verdict.
- `src/report-files.ts` — safe relative-path check and recursive report-directory listing shared by the verifier and CLI.
- `src/commands.ts` — optional `/research-report list|latest|verify|trail` handlers over the report-root scan.
- `client.js` — optional DSH browser module (`dsh.client`, `exports["./client"]`) registering the keyed `research_report` result card and locale dictionaries.
- `src/tools/` — the four Consumers: `evidence_add`, `research_report` (sealed | background | gathered branches), `ledger_query`, `research_trail`.
- `scripts/` — `prepare.mjs` (self-contained build), `verify-self-contained.mjs`, `verify-artifacts.mjs`, `check-readme-sync.mjs` (five-language gate), `verify-frozen-contract.mjs` (cross-plugin contract gate), `loader-runner.mjs` (real Loader composition runner), `release.mjs` (bump + stamp + gate + commit + tag, never pushes), `changelog-section.mjs`, `fix-dts.mjs`.
- `test/` — vitest; REAL `Context`/`SessionStore`/`Session`/`SystemPrompt`/`ToolRuntime`/`LocalJobRegistry`/`WebRuntime` from the 0.3.0-rc.3 peers. Only the network backends are scripted providers registered through the real `ctx.web` registries; background-job tests run unowned (the minimal harness agent is not enrolled in a real agents registry, which job-ownership validation requires).
- The advisory tests use a scripted `ctx.llm` service and real `ctx.jobs`; command tests mount the real `CommandRuntime`; the client test executes `client.js` in a VM with a minimal React factory.
- `fixtures/` — three local documents for the keyless end-to-end flow (evidence → seal → tamper → contradicted).

## Hard rules applied here

- **The ledger is the source of truth.** DSH 0.3.0-rc.3's `KNOWN_SESSION_EVENT_TYPES` contains only in-repository types; out-of-tree plugin events are outside it by construction and event-name registration was rejected. The `research-report/*` events therefore never persist in a normal external installation; the adaptive append gate stays false and the ledger journals are authoritative. Never append unconditionally.
- **Snapshots are immutable.** Same content dedupes; an id reused with different content fails loud; a "tampered" object is never "repaired" — verification over it yields `contradicted`.
- **A seal covers the manifest and every manifest-listed file.** The verifier rejects missing/tampered listed files and unregistered files, except the known post-seal artifacts `manifest.json`, `verifier-note.md`, `advisory-review.json`, and `signature.json`. The tagline/README must not imply those post-seal artifacts are covered.
- **Gaps and contradictions are explicit.** Unverified/contradicted claims keep body markers and populate Appendix A; gather never fabricates evidence and never auto-assembles.
- **No tunables hardcoded.** Every knob is a validated `Config` field with a default in `src/config.ts`, an inline comment in `cordis.patch.yml`, and a row in the five-language README configuration table.
- **No direct network, no workspace escape.** All HTTP goes through `ctx.web`; the only model call is the explicitly enabled advisory review through `ctx.llm`; local reads resolve against the workspace root with both sides `path.resolve`d before comparison.
- **Execution host stays local-only.** The four file-backed tools deliberately omit `host`; do not add `host: 'bound'` without moving ledger/report/source storage, background jobs, data-quality handling, and sandbox policy to the remote host. Service/command paths fail with `REMOTE_HOST_UNSUPPORTED` when they observe a remote session selection.
- **Source files need a text projection.** `sourceFile` bytes go to `ledger/blobs`; claims still bind `content` (or a session projection). No projection fails closed. No PDF/Office/image extractor is built in; do not imply that `sourceFile` is extracted text.
- **Advisory is independent and non-authoritative.** It writes only `advisory-review.json`; never add advisory findings to the manifest, verdicts, seal, or deterministic `ok`, and never treat model output as evidence.
- **This plugin registers no waterfall listeners.** If one is ever added, allow/passthrough MUST call `next()`.
- **Frozen contracts stay byte-exact.** The `assemble` block in `src/service.ts` and the `CitationCheck*` block in `src/verify.ts` are shared verbatim with sibling plugins; `pnpm run verify:frozen-contract` must stay green.

## Checks

`pnpm run check && pnpm pack` (the aggregate gate includes lint, version/README sync, typecheck, tests, coverage, self-contained/lockfile checks, frozen contract, build, and artifact checks). `pnpm pack` is the final packaging smoke.

- `typecheck` resolves `@deepseek-ai/*` through the installed 0.3.0-rc.3 peers; `typecheck:ci` clears `skipLibCheck` and enables `verbatimModuleSyntax` against the published types. Both must stay green.

## Release

`node scripts/release.mjs <x.y.z>` bumps package.json + `src/version.ts`, stamps the CHANGELOG `[Unreleased]` section, re-runs the full gate, and commits + tags (never pushes). `git push origin main --follow-tags` triggers `.github/workflows/release.yml`, which re-runs the gate, publishes to npm with provenance, and creates the GitHub Release from the stamped CHANGELOG section. Version `0.5.1` is the current release after the `0.5.0` P0–P3 feature release; the historical npm gap `0.4.8`–`0.4.12` is documented in the CHANGELOG and was not retroactively published.

## Docs

- Five-language READMEs (`README.md`, `README-en.md`, `README-es.md`, `README-pt.md`, `README-hi.md`) — keep all five in sync; the English file is the source of truth. `scripts/check-readme-sync.mjs` (CI) enforces section structure and configuration-table keys.
- GitHub topics `dsh`, `dsh-plugin`, `deepseek-harness`, `cordis`, `research`, `evidence-ledger`, `verifiable-report`, `audit`, `citation-verification` (mirror `package.json` keywords).
- License is Apache-2.0 (`LICENSE` + the package.json `license` field). `THIRD_PARTY_NOTICES.md` documents the build-time dependencies.
