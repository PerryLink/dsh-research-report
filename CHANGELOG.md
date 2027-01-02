# Changelog

## [Unreleased]

## [0.5.11] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.5.10] - 2026-12-27

- Compatibility: support DeepSeek Harness `0.4.0-rc.1` and Node `>=24.9.0 <25 || >=26.13.1`.

## [0.5.9] - 2026-12-26

- feat(seal): emit research-report/after-seal event with manifest sealHash after durable write

## [0.5.8] - 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## [0.5.7] - 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.5.6] - 2026-12-21

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.5.5] - 2026-12-20

- Add v2 modules, tests and main-entry wiring.

## [0.5.4] - 2026-12-19

- Docs: add the 3–5 minute reproducible demo (`docs/DEMO.md`, `docs/demo/run-demo.mjs`) and explicit no-telemetry statements to all five READMEs.

## [0.5.3] - 2026-12-18

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.4 and refresh the README verification stamps; devDependencies/toolchain pins are aligned to 0.3.0-rc.4 (engines.dsh/peers only append >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.5.2] - 2026-12-17

### Changed

- Rebaseline to DeepSeek Harness 0.3.0-rc.3 (Cordis 4.2.1): refresh devDependencies, lockfile, compatibility list, compat matrix, README version notes and compatibility docs. Existing rc.2 audit fixes are unchanged; no runtime behavior changes.

## [0.5.1] - 2026-12-16

- Optional workspace-aware numeric bridge: when `ctx.dataQuality` exposes the newer `verifyCitationsIn(workspace, request)` method, dataset citations are checked against the claim's resolved workspace root; older providers still use the frozen `verifyCitations(request)` fallback. No declared dependency or frozen contract changes.

## [0.5.0] - 2026-12-15

### Added

- Self-contained sealed reports: by default (`includeEvidence: bound`) the bound evidence text is copied to `evidence/<sha256>` beside `report.md`; `manifest.files` lists every sealed file with its hash and byte length, and the verifier rejects unregistered files. `dsh-research-verify` can now re-check claims from the report directory alone; `--ledger` remains available for legacy/hash-only reports and preserved source blobs.
- Session-scoped storage: relative `ledgerRoot`/`reportRoot` resolve against the calling session's working directory (with the launch cwd as fallback), so Desktop and multi-workspace sessions get separate ledgers and reports. Absolute configured roots stay host-level.
- Optional `ctx.sessionQuery` evidence: `evidence_add` with `sessionRef` and no inline content captures a deterministic event-range projection; inline content must appear verbatim in that projection. The projection version and verification flag are recorded.
- `/research-report list|latest|verify|trail` human commands, mounted only when `ctx.commands` exists, backed by a report-root scan; no model turn is created.
- Optional browser result card for `research_report` through the keyed `tool.call.toolview` slot (`client.js`, `dsh.client`), with localized copy, seal prefix, verdict counts, and clickable report/manifest paths. `tool/result.meta` now carries additive `kind`, `sealHash`, and `counts`.
- Optional detached Ed25519 attestation: `signingKeyPath` (or `DSH_RESEARCH_REPORT_SIGNING_KEY_PATH`) signs the exact manifest bytes into `signature.json`; the private key is never copied. `dsh-research-verify --public-key` verifies it without changing the deterministic seal.
- Optional structured claim annotations (`quantity`, `range`, `relation`, `derived`) validated and checked against claim text and bound evidence, stored in the ledger and manifest.
- Optional non-authoritative advisory model review: a post-seal `ctx.llm` one-shot job writes `advisory-review.json` using the captured session model route. Advisory findings never enter the manifest, verdicts, seal, or deterministic `ok`; missing route/services produce an explicit skipped file.
- Original binary/Office/PDF source preservation: `evidence_add` accepts a workspace-relative `sourceFile`, stores exact bytes in the ledger blob CAS, and seals `sourceFile` metadata while claims continue to bind the supplied text projection. No text projection fails closed. The verifier checks source blobs when a ledger reader is available.
- Inline claim/evidence references in report paragraphs, a bilingual marker legend when any claim is flagged, and a model-facing delivery instruction to use `present` when available.

### Fixed

- Keep `src/version.ts` equal to `package.json`; add the source-version assertion to `check:version` and run that gate in release.
- Remove the nonexistent "model review" claim: the post-seal verifier job is a deterministic re-verification, and `verifier-note.md` names it accordingly.
- Record web-fetch provenance (`originStatus`, `originContentKind`, `originTruncated`, `requestedOrigin`) in evidence, manifest, report appendices, and tool results; flag truncated snapshots in verdict notes and gathered gaps.
- Pass the calling Session's model route to `ctx.web.search`, matching `dsh-tool-web`.
- Replace the silent drop of `sessionRef` without content with sessionQuery auto-capture or a loud failure.
- Check workspace file size before loading it, instead of reading a huge file before applying `maxEvidenceBytes`.
- Correct the fetch/SSRF documentation: `dsh-base` mounts `web-fetch-http`, whose default HTTP provider does not restrict private destinations, and deployments must cover `evidence_add`/`research_report` in their policy.
- Document that out-of-tree `research-report/*` session events cannot reach the host event vocabulary in DSH 0.3.
- Include `research_trail` in the capability metadata and system prompt; update stale tool/version references in READMEs and AGENTS.md.
- Reject remote execution-host service calls explicitly (`REMOTE_HOST_UNSUPPORTED`); all four file-backed tools remain deliberately local-only because a partial `host: 'bound'` implementation could write to the wrong machine.

### Changed

- Verified the plugin against DeepSeek Harness `0.3.0-rc.2` (dev/test peers, five-language README stamps), added `0.3.0-rc.2` to `dshWorkshop.compatibility.dshVersions`, and added the 0.3 line to the compatibility workflow.
- Added the optional `@deepseek-ai/dsh-commands` peer and declared `network:ctx-llm` in package metadata for advisory review.
- Release-integrity note: npm historically skipped `0.4.8`–`0.4.12` while GitHub tags/releases existed. Those releases are not retroactively republished here; publication requires explicit release authorization. Version `0.5.0` was the feature release containing the P0–P3 work above; `0.5.1` is the current release.

## [0.4.14] - 2026-12-15

### Fixed

- Docs: state that the report seal is self-issued (not an external trust anchor) and that zero-claim sealed reports can pass vacuously; add SECURITY.md limits and verifier CLI coverage. No API change.

## [0.4.13] - 2026-12-15

### Fixed

- Security, correctness, documentation, and DSH 0.3.x compatibility fixes from the 2026-12-14 audit; peer dependencies aligned to the 0.3 line.

### Fixed

- Docs: the Spanish, Portuguese and Hindi READMEs now carry the "current version" line (`0.4.12`), matching the Chinese and English editions and `package.json`. No code/API change.

## [0.4.12] - 2026-12-13

### Changed

- Docs: the five-language README hero is now a **real tool-result-card screenshot** instead of an illustrative banner — `docs/assets/dsh-research-report-tool-card-2026-12-13.png`, captured with Playwright from the live DeepSeek Harness `dsh-v0.3.0-rc.1` Web UI rendering a fixture session whose tool results are this plugin's genuine `evidence_add` + `research_report` output: the repo's committed `fixtures/market-size.md` snapshot is registered into an isolated ledger, one claim (c-size) is bound to it and the report is sealed with the SHA-256 of `manifest.json` (1 verified claim, 1 evidence bound). `capture.json` and `screenshots.json` now record the capture as `real: true` together with the session fixture, generation command, selectors, assertions and sha256, plus how the input was constructed (committed fixture; isolated /tmp ledger/report roots). README version lines synced to 0.4.12. Generated banner/flow/demo images stay in docs/assets as illustrative mockups. No code/API change.

## [0.4.11] - 2026-12-13

### Changed

- Image assets are now labelled as **Illustrative mockup** (frames rendered from real command output, not screenshots): README captions/alt text were corrected, and `capture.json`/`screenshots.json` record the illustrative flag. No code/API change.

## [0.4.10] - 2026-12-13

### Changed

- README language filenames switched from `README.<lang>.md` to `README-<lang>.md` so the npm package page selects `README.md` (npm takes the alphabetically last `README*` file). Five-language switch links, `package.json#files`, and packaging checks were updated accordingly. No code/API change.

## [0.4.9] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-rc.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.4.8] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-alpha.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-alpha.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

### Changed

- **Systemic release hygiene.** `engines.dsh` is now the single tested range `>=0.2.2-0 <0.3.0` (the old `<0.4.0-0` tail admitted the untested 0.3 line) and `engines.node` follows the host: `^24.22.3 || >=26.13.1`. `compat.yml` now matrix-tests DSH `0.2.2-rc.5` (npm latest) alongside `0.2.3-alpha.4` (npm alpha) on Node 24. Added `scripts/check-version-sync.mjs` (`check:version`) and `scripts/check-published.mjs` (`check:published`); README version stamps now match `package.json` 0.4.7. Peer `@deepseek-ai/dsh-*` ranges are intentionally left as-is (the host only gates on `engines.dsh`).

## [0.4.7] - 2026-12-05

### Changed

- Compatibility: migrate the test harness, Loader composition runner, and tool-schema assertions to DeepSeek Harness 0.2.3-alpha.4 — session-store/data/projection composition rows, the R6 array-backed session helper in place of `ctx.sessions.create`, `ctx.tools.getAll()` in place of `schemas()`, tool-registry-native, and the updated host event vocabulary.

## [0.4.5] - 2026-11-22

### Changed

- Marketplace display metadata: icon, localized title/description, author.

## [0.4.4] - 2026-11-22

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.1 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## [0.4.3] - 2026-11-18

### Changed

- Align with the 0.2.2-rc.4 host line and refresh the language READMEs.


## [0.4.1] - 2026-11-13

### Changed

- **The sibling-facing seam is now declared, not implied.** `src/service.ts` documents the two supported surfaces: the frozen in-process `assemble()` → `AssembleReportResult.reportDir`, and the event-driven `tool/result.meta.{reportFile,manifestFile}` projection (absolute paths, sealed results only, additive-only fields, never renamed). `test/meta-contract.spec.ts` pins the projection's shape. No behavior change. Addresses #27.

## [0.4.0] - 2026-11-10

### Added

- `research_trail`: read-only claim → evidence → verdict trail. Joins the
  registered claims with their evidence and stored verdicts, marks claims with
  no resolvable evidence as unbound, lists dangling evidence ids, and returns
  Markdown plus structured rows. No new storage, no verdict changes.

## [0.0.1] - 2026-11-05

### Changed

- **Host 0.2.2 line support.** devDependencies move from 0.2.1-rc.2 to 0.2.2-rc.1, cordis to 4.1.0 / include 1.1.0 / loader 1.1.0, and schemastery to ~3.19.0 so a single copy resolves against `@deepseek-ai/dsh-llm` 0.2.2. `engines.dsh` appends `>=0.2.2-0 <0.3.0` (append-only) and `engines.node` becomes `^22.19.0 || >=24.9.0`.

### Fixed

- **Tool dispatch uses the 0.2.2 batch executor.** `ctx.tools.execute()` now takes `{ calls, signal }` with JSON-encoded `arguments` and settles `{ results }`; the native executor is mounted in the test harness and listed in the loader composition rows because raw batch execution moved behind a pluggable executor in 0.2.2.
- **Loader composition surfaces row failures again.** cordis 4.1.0 settles a failed row on its fiber instead of rejecting `loader.await()`; the runner awaits every row fiber so a broken row fails loud.
- Add `@deepseek-ai/dsh-package-manifest`: `@deepseek-ai/dsh-llm` 0.2.2's published types import it but its manifest does not declare it.

## [0.3.30] - 2026-10-22

### Fixed

- **Workspace-path evidence now resolves against the session's working directory (issue #23).** The provider captured `process.cwd()` at mount and used it for every `evidence_add` path origin. On DSH Desktop the main process runs with its cwd set to the profile directory, so a real workspace file was read as `~/.dsh/profiles/<name>/...` (`ORIGIN_UNREADABLE`) and an absolute path was rejected as outside the workspace (`ORIGIN_OUTSIDE_WORKSPACE`). The provider now resolves the root per call: an explicit `workspaceRoot` config wins, otherwise the host's session-scoped `workingDirectory` service, and only then the launch cwd. A missing or throwing host service falls back instead of failing the tool. `workspaceRoot` is documented in all five READMEs; tests cover the session directory, the explicit override, and the fallback.

## [0.3.29] - 2026-10-19

### Fixed

- Update the rc.2 regression locks: the host event vocabulary is 62 (not 59), and background job ids are hex/UUID-shaped rather than numeric.

## [0.3.28] - 2026-10-19

### Fixed

- Restore the CI type gate by overriding `@deepseek-ai/schemastery` to 3.18.5 in the workspace, so the 0.2.1 host peer graph no longer loads both 3.18.4 and 3.18.5 type trees (TS6200 duplicate identifiers).

## [0.3.27] - 2026-10-19

### Fixed

- **A verifier failure after the seal is written no longer fails `research_report` (issue #11).** The report directory is already durable at that point; the machine check is now wrapped, a failure is recorded in `verifier-note.md`, and the sealed value is still returned. Regression test covers a rejected verifier.

## [0.3.26] - 2026-10-19

### Fixed

- **Version constant synced to the published package.** `src/version.ts` still said `0.3.23`, so `0.3.25` stamped sealed manifests and verification records with the wrong version. It now matches `package.json` at `0.3.26`.

## [0.3.25] - 2026-10-19

### Fixed

- **`verify-sealed` now fails when a claim re-check mismatches (issue #12).** The JSON/SARIF envelope already carried `claimChecks`, but `ok` was computed only from the hashes and the gap/disproof sections, so tampered ledger evidence could still exit 0 while the per-claim section showed a contradiction. `ok` now requires every re-checked claim to match; the no-ledger mode (`skipped-no-ledger`) is unaffected.

## [0.3.24] - 2026-10-18

### Changed

- Move `tsdown`/`typescript` (and `@types/react` where present) from runtime dependencies to devDependencies. Git installs still build: pnpm installs devDependencies for a git dependency and runs `prepare`; npm tarballs ship the built `lib/`. The runtime tree no longer carries the build chain.

## [0.3.23] - 2026-10-18

### Changed

- Add a 1280×720 hero and a 960×540, 4-second terminal GIF rendered from the test run; `screenshots.json` is an object array and `capture.json` records the command.

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.22] - 2026-10-10

### Changed

- The README now carries the terminal demo and an animated version of it: the same
  real run, shown assembling line by line. The static image stays as the primary
  one, because a crawler or an assistant can read a PNG and cannot read a GIF.

  Both frames are that plugin's own output — the card is generated by running its
  code over its own fixture, not drawn by hand.


## [0.3.21] - 2026-10-06

### Changed

- **The declared peer band did not admit the line the package runs on.** The dev/test pins sit on `0.2.1-alpha.1`, but the band stopped at `>=0.2.0-0 <0.3.0`, which semver's prerelease rule cannot extend to a `0.2.1` prerelease. A `|| >=0.2.1-0 <0.3.0` clause is appended (and mirrored in `engines.dsh`), as every earlier prerelease tuple gained its own clause. The `0.1.6` floor is unchanged and no earlier clause is restored.
- The five READMEs state the resulting band; the published tarball still carried the pre-`0.2.0` one.


## [0.3.20] - 2026-10-05

### Changed

- Raise the declared host floor to `0.1.6`, which is the line this package actually runs on. The peer band previously admitted `0.1.2-rc.1`, `0.1.5-alpha.1` and `0.1.5-rc.2`, but those lines are **incompatible at the host protocol level**, so the claim was false — and it was not merely theoretical: the Compat matrix failed on every pre-`0.1.6` leg while passing every leg from `0.1.6-alpha.2` on.
  
  Root cause, measured rather than inferred:
  
  - On `@deepseek-ai/dsh@0.1.2-rc.1` this package cannot activate: `typert-loader: ... invocation parameter codec is not backed by a zod v4 schema` → `plugin tree failed to load: 1 entry did not activate`. The same tarball loads on `0.1.6-alpha.2`.
  - The host source confirms the protocol changed between those lines: the `is not backed by a zod v4 schema` validator exists at `dsh-v0.1.2-rc.1`, `dsh-v0.1.5-alpha.1` and `dsh-v0.1.5-rc.2`, and is gone from `dsh-v0.1.6-alpha.2` onward.
  - Those lines are also **unreproducible from their own metadata**: `dsh@0.1.2-rc.1` declares `^0.1.2-rc.1` for its own sub-packages, so a fresh install drifts to newer sub-package code (measured: `dsh-app-boot` now demands a Cordis HMR service the old host does not provide).
  
  No plugin-side change can fix this. Narrowing the band corrects the declaration instead of continuing to advertise unsupported hosts. The Compat matrix drops the removed lines rather than testing hosts we do not claim.


## [0.3.19] - 2026-10-05

### Changed

- Correct the release date in the previous section, which was stamped with the literal string `undefined` by the release stamper. No content or behaviour change; the version is bumped only because npm will not republish an existing version.


## [0.3.32] - 2026-11-05

## [0.3.18] - 2026-10-04

undefined

## [0.3.17] - 2026-10-04


### Changed

- Host pins move to `0.2.1-alpha.1`; re-verified against that host line. Every `@deepseek-ai/dsh-*` dev/test dependency now pins `0.2.1-alpha.1`, the `dshWorkshop.compatibility.dshVersions` timeline appends `0.2.1-alpha.1`, and the compatibility baseline in every README records the `dsh-v0.2.1-alpha.1` host. The declared host ranges (`engines.dsh` and the `peerDependencies` union) gain the `|| >=0.2.0-0 <0.3.0 || >=0.2.1-0 <0.3.0` clauses: the previous upper bound was `<0.2.0`, which under semver rejects every 0.2.x host, so the probe host itself was not installable. Nothing was narrowed — the `0.1.x` clauses are unchanged, in place and in order.

## [0.3.16] - 2026-09-25

### Changed

- Host pins move to `0.1.7-rc.2`; re-verified against that host line. Every `@deepseek-ai/dsh-*` dev/test dependency now pins `0.1.7-rc.2`, the `dshWorkshop.compatibility.dshVersions` timeline appends `0.1.7-rc.2`, and the compatibility baseline in every README records the `dsh-v0.1.7-rc.2` host. The declared host ranges (`engines.dsh` and the `peerDependencies` union) are deliberately **unchanged** — they already admit `0.1.7-rc.2`, and a range is what the manifest accepts, not what has been tested.

## [0.3.15] - 2026-09-24
### Changed

- The host pins move to `0.1.7-rc.1`: every `@deepseek-ai/dsh-*` dev/test pin moves from `0.1.7-alpha.2`, and `dshWorkshop.compatibility.dshVersions` records `0.1.7-rc.1` (appended — the timeline stays append-only). Re-verified against that host line. The declared peer ranges and `engines.dsh` are deliberately **unchanged**: `0.1.7-rc.1` already satisfies their `>=0.1.7-0 <0.2.0` clause, and the family keeps peer ranges wider than the verified line rather than narrowing them to it.

## [0.3.14] - 2026-09-23

### Fixed

- The `ctx.jobs` rework broke the declaration build: `JobOutcome.output` is gone, `JobHooks.readOutput` is gone, `JobSpec.run` now receives a `JobHandle`, and `JobSpec.owner` is a `SessionId` rather than an `Agent`. Both producers (`startAssembleJob` in `src/tools/research-report.ts`, `startVerifierJob` in `src/provider-local.ts`) now write their text with `JobHandle.append` and use `JobHandle.updateProgress` for the live phase line, `JobSpec.run` threads the handle in, and `owner: exec.agent` became `owner: exec.agent.id` (`dsh-agent`'s `Agent.id` is a branded `SessionId`); the repo's structural `JobsRuntime.start` face was widened to match. `JobOutcome.result` is deliberately left unset, because both are stream jobs.
- `test/events-gate.spec.ts` pinned the host vocabulary size at 58; the `0.1.7` line adds the session-format-V4 `developer/message` event, so the count is 59 (measured on this machine: `0.1.5-rc.2` = 56, `0.1.6-alpha.2` = 58, `0.1.7-alpha.2` = 59). This was a stale host fact, not a regression. The expectation is updated AND strengthened: a new test pins the composition by name (`developer/message` present; `workspace/changes`, `user/message`, `assistant/message`, `tool/result` still present), so a future wave that adds one type and removes another can no longer pass on the count alone. The companion assertions — no `research-report/*` type in the host vocabulary, and no audit event appended on a host that does not know it — are unchanged.
- `test/index.spec.ts`'s background-job test read `read.text`, which the `0.1.7` line replaced with offset-ordered `read.chunks`; it now joins the chunk texts and keeps the same assertion (`toContain('report sealed:')`), because the job really does deliver the sealed summary through `JobHandle.append`.

### Changed

- Move every `@deepseek-ai/*` devDependency to `0.1.7-alpha.2`, and the `@deepseek-ai/cordis` / `@deepseek-ai/schemastery` dev carets to `^4.0.4` / `^3.18.4`, the versions that line declares. `pnpm dedupe` collapsed a second Schemastery copy (3.18.2) that the old lockfile preserved under an optional sibling's dependency — the exact shape that makes `Volatile` resolve differently across the tree — so the lockfile now resolves one `@deepseek-ai/schemastery@3.18.4` and one `@deepseek-ai/cordis@4.0.4`.
- Every declared host range — `engines.dsh` and the five `peerDependencies` bands — gains the `|| >=0.1.7-0 <0.2.0` arm, so the bands now admit the `0.1.7` prerelease line. Under semver's prerelease rule a range whose only prerelease comparators sit on earlier version tuples cannot admit a later alpha, so the previous three-clause form excluded the very host this release targets. No existing arm was removed or narrowed.
- `dshWorkshop.compatibility.dshVersions` gains `0.1.7-alpha.2`, and all five READMEs name the verified line.
- A new `typecheck:checkout` ruler (`tsc -p tsconfig.checkout.json --noEmit`) compiles against the local harness checkout's built type faces alongside the published-face ruler.
- The compat workflow now exercises the `0.1.7-alpha.2` host line in addition to the earlier declared lines, so the matrix covers every line this package declares.

## [0.3.13] - 2026-09-22

### Changed

- Clarify the host-vocabulary lock's provenance: the size assertion in `test/events-gate.spec.ts` tracks the **installed peer line**, not the checkout. On the `0.1.6-alpha.2` peers it is 58; the `0.1.7-alpha.1` checkout is 60 (it adds `developer/message`; `workspace/changes` is already in alpha.2). No assertion changed. The peer-pin bump that would move this number is tracked separately, because raising it also moves the two `dsh-settings-file` / `dsh-agent-presets` package names this plugin's siblings depend on.

### Fixed

- Repair a mojibake artifact in the `package.json` `description`: two em dashes had been double-encoded into `U+95B3`. The registry metadata and the npm package page rendered the corrupted text, and a raw CJK code point has no business in that field at all.
- Correct `src/version.ts`, which still declared `0.3.11` while `package.json` and the published tarball were `0.3.12`. `VERSION` is not cosmetic here: it is stamped into every sealed `manifest.json` (`provider-local.ts`) and into the verification record (`verify-sealed.ts`), so the published `0.3.12` labelled its own durable artifacts with the previous release's version. The release script (`scripts/release.mjs`) is documented to bump this file alongside `package.json`; it did not.

## [0.3.12] - 2026-09-19

### Added

- `pnpm run check:lockfile` (`scripts/check-lockfile-drift.mjs`) fails fast when `package.json` and `pnpm-lock.yaml` disagree; the probe is read-only and the documented checks chain runs it alongside the other gates.

### Changed

- The release workflow now publishes through **npm trusted publishing** (OIDC) instead of the long-lived `NPM_TOKEN` secret: `setup-node` no longer sets `registry-url` (its empty `_authToken` line made the registry answer 404 on PUT), npm is upgraded to >= 11.5.1 before publishing, and the "NPM_TOKEN is not set -> skip" guard is gone so a missing publisher cannot turn a release into a silent no-op.
## [0.3.11] - 2026-09-18

### Added

- Pin the adaptive audit gate with a regression lock (`test/events-gate.spec.ts`): the host vocabulary size (58 on the `0.1.6-alpha.2` line — a red there means the upstream vocabulary moved and the set must be re-snapshotted), the fact that every `research-report/*` type stays outside that set, and an end-to-end assertion that a real `evidence_add` run writes nothing to the session log. Reverse-verified: making the append unconditional turns the third assertion red.

### Changed

- Raise the `@deepseek-ai/dsh-*` dev/test pins from `0.1.5-rc.2` to `0.1.6-alpha.2` and pin the transitive peers (`dsh-user-approval`, `dsh-invariants`, `dsh-scope`, `dsh-brand`) to the same line: the published-line ruler resolves a consistent graph again (before the alignment `dsh-user-approval` imported a `CallId` export that the alpha.2 `dsh-llm` no longer provides).
- Declare `dsh.manifestVersion: 1` and the canonical three-clause `engines.dsh` (G-3).

### Docs

- Restate the audit-gate contract version-neutrally and cover the `0.1.6-alpha.2` `SurfaceIntent` third parameter: a non-surface audit type still cannot be stamped, so the gate remains the only correct shape. `research-report/*` events do not land in the session log on this line — the ledger journals stay the durable source of truth. Five-language READMEs re-anchored to `dsh-v0.1.6-alpha.2`.

## [0.3.10] - 2026-09-12

### Changed

- Rename the four translated READMEs to `README-<lang>.md`. npm selects the package-page readme as the first markdown file matching its `{README,README.*}` glob (`@npmcli/package-json`, publish path), and that glob order puts `README.<lang>.md` ahead of `README.md` — so npm was serving the Simplified-Chinese file for this package too (measured on 15/15 sampled packages of the family). The new names sit outside the glob, so the English source is served again. No content changed apart from the language-switcher link each translation holds to its siblings, and the repo readme gate still passes. Takes effect with the next release; an already-published version cannot gain a corrected readme retroactively.
- Pin the `@deepseek-ai/dsh-*` dev/test dependencies to the published `0.1.5-rc.2` line and record `0.1.5-rc.2` in `dshWorkshop.compatibility.dshVersions`; the monthly Compat workflow now runs against `0.1.5-rc.2`. The peer range `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` is unchanged, so no supported host line is dropped.

## [0.3.9] - 2026-09-10

### Changed

- Pin the `@deepseek-ai/dsh-*` dev/test dependencies to the published `0.1.5-rc.1` line and record `0.1.5-rc.1` in `dshWorkshop.compatibility.dshVersions`; the monthly Compat workflow now runs against `0.1.5-rc.1`. The peer range `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0` is unchanged, so no supported host line is dropped.

### Docs

- Refresh the five-language README compatibility baseline to `dsh-v0.1.5-rc.1` (verified 2026-09-10).

## [0.3.8] - 2026-09-09

### Fixed

- Adapt the test harness to the renamed system-prompt persona config: `mountBase` mounts `SystemPrompt` with `{ personaPrefix: '' }` instead of the removed `{ persona: '' }` key, restoring green `typecheck` and `typecheck:ci` against DeepSeek Harness `dsh-v0.1.5-alpha.1`. The mount is behavior-identical (an empty prefix renders no section and `includeHarnessIdentity` keeps its default), so the rendered test prompt is unchanged.

### Changed

- Align the `@deepseek-ai/dsh-*` peer ranges to `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0`, pin the dev/test dependencies to the published `0.1.5-alpha.1` line, and record `0.1.5-alpha.1` in `dshWorkshop.compatibility.dshVersions`. The `0.1.5-alpha.1` seams (session format V3, `ctx.agent` removal, type-only `Inbox` interface) need no `src/` change: the plugin consumes none of them, keeps the `SessionEventMap` merges and the adaptive `research-report/*` event gate, and stays compatible with the `0.1.2-rc.1` line. No behavior change.
- Run the `compat` profile job as a matrix over both declared peer lines (`0.1.2-rc.1`, `0.1.5-alpha.1`), so every supported line keeps a real install/mount/uninstall smoke instead of only the older one.

### Docs

- Refresh the five-language README compatibility sections to the `dsh-v0.1.5-alpha.1` baseline (verified 2026-09-09), the dual peer range, and the `0.1.5-alpha.1` dev pin; correct the stale `rc.2` `Session.append` wording. `AGENTS.md`, `THIRD_PARTY_NOTICES.md`, and the CI typecheck step label record the same facts, and the notices now match the manifest on `@deepseek-ai/cordis ^4.0.2` / `@deepseek-ai/schemastery ^3.18.2`.

## [0.3.7] - 2026-09-08

### Docs

- Repair GBK mojibake in the package.json description (the U+95B3 U+003F marker pair restored to the arrow/dash of the clean 0.3.0 text) and translate the leftover Chinese appendix/note strings in the EN/ES/PT/HI READMEs; no behavior change.

## [0.3.6] - 2026-09-07

### Docs

- Fix the DSH plugin badge URL: shields.io rejects the four-segment static badge form with "404 badge not found"; the label now uses the documented double-dash form (`dsh--plugin`), rendering identically; no behavior change.

## [0.3.5] - 2026-09-07

### Fixed

- Align the `@deepseek-ai/dsh-*` peer ranges to `>=0.1.2-rc.1 <0.2.0`: the older `>=0.1.0-rc.8 <0.2.0` band resolved to only the `0.1.0-rc.8` prerelease under registry-driven resolution and broke fresh tarball installs; no behavior change.

### Docs

- Refresh the five-language README support-version wording: the verified GitHub tag `dsh-v0.1.3-alpha.1` now leads the compatibility claim, while npm `0.1.2-rc.1` stays the published dependency-pin line (peers `>=0.1.2-rc.1 <0.2.0`); no behavior change.


## [0.3.4] - 2026-09-04

### Changed

- Align the devDependency pins to the published dsh `0.1.2-rc.1` line (10 `@deepseek-ai/dsh-*` packages), the `dshWorkshop` compatibility list, and the compat/CI probes; the five-language READMEs and AGENTS facts record the rc.1 line. No behavior change (the seam re-check on the 0.1.3-alpha.1 checkout found no consumer-facing break; the adaptive `research-report/*` event gate behaves identically on `0.1.2-rc.1`).

## [0.3.3] - 2026-09-02

### Docs

- Sync the five-language READMEs to the 0.1.2-alpha.5 facts; no behavior change.

## [0.3.2] - 2026-09-02

### Changed

- Align the devDependency pins to the published dsh 0.1.2-alpha.5 line and re-verify the adaptation claims; no behavior change.

## [0.3.1] - 2026-09-01

### Changed

- Align the devDependency pins to the published dsh `0.1.2-alpha.3` line (10 `@deepseek-ai/dsh-*` packages) and align `cordis`/`schemastery` to `^4.0.2`/`^3.18.2`. The adaptive event mirror keeps failing safe on `0.1.2-alpha.3` (`Session.append` still cannot stamp the `ignorable` marker); the five-language READMEs record the alpha.3 fact.

## [0.3.0] - 2026-08-26

### Added

- Standalone verifier CLI with SARIF/JSON output for offline citation verification.

### Fixed

- Exclude the self-executing verifier CLI entry from coverage (CI).

## [0.2.0] - 2026-08-23

### Added

- Pre-delivery re-audit with verdict drift detection: `assemble` re-runs the byte-level (and optional numeric-bridge) verification for every bound claim offline before sealing, journals each re-audit to `verification.jsonl` (claim hash + evidence object hashes + timestamp + verdict + prior/drift flags, deterministically serialized), and downgrades a claim whose stored verdict was `verified` but whose re-audit no longer confirms to `contradicted` (counted in the report summary and the tool result). The journal is sealed with the report and registered in the manifest as an optional `verification` field, so the seal hash covers it.
- Explicit `insufficient` verdict state in the claim/verdict layer (evidence is bound but insufficient to confirm or falsify — a citation not locatable with no contradiction signal); rendered with the `[证据不足]` body marker and the `🔍 insufficient` Appendix A row. The frozen `CitationCheckRequest`/`CitationCheckResult` block and the frozen three-state `AssembleReportResult` surface are unchanged; `insufficient` folds to `unverified` only at the frozen cross-plugin projection.
- `disconfirmation.jsonl` falsification ledger in the sealed directory: every contradicted claim with its evidence references and contradiction note, deterministically serialized, re-hashable, registered in the manifest as an optional `disconfirmation` field, and rendered as the `Appendix D: Disconfirmation log (证伪记录)` section.
- Pre-seal interception (no tunable): before writing `report.md`/`manifest.json`, the pre-delivery re-audit's hard signals — verdict drift, tampered/missing bound evidence, or an audit-journal serialization failure — block the seal and fail loud (`SealBlockedError`) with the concrete reasons listed.
- `disproven` verdict state: the byte-level check now marks a label-anchored value mismatch as `disproven` (evidence content explicitly falsifies the claim), and the numeric-bridge mismatch maps to `disproven` too, while `contradicted` is reserved for tampered/missing evidence. Rendered with the `[已证伪]` body marker and the `🚫 disproven` Appendix A/D row.
- Negative-knowledge ledger (`disproofs.jsonl`, keyed by claim content hash): a disproven claim is remembered; the same text re-reported against unchanged evidence is forced back to `disproven` (blocking a re-report as `verified`), and only re-verifies once the bound evidence changes. `disconfirmation.jsonl` now records both `contradicted` and `disproven` entries.
- Deterministic DOI validation (zero network) for `evidence_add`: `10.xxxx/xxxx` structure, a recognized-prefix whitelist, and a DOI character-set constraint; invalid DOIs fail loud (`INVALID_DOI`) and DOI evidence requires inline content (never fetched).
- `requireJournalMetadata` config (default `false`): when enabled, DOI-typed evidence missing a journal name or publication year fails loud (`MISSING_JOURNAL_METADATA`); non-DOI evidence is never gated.
- Read-only verifier loop: after sealing, a deterministic `verifySealedReport` fallback (zero network, zero model) recomputes the seal hash, the report hash, and the audit-journal hashes, re-runs the byte-level + integrity check for every claim, and confirms the gap/disproof sections; its machine-check section is written to `verifier-note.md`. When `ctx.jobs` is mounted a read-only `research-report-verify` job is also spawned (the model review is an enhancement); without jobs it is skipped gracefully (`verifier: skipped (jobs unavailable)`).
- `sessionRef` evidence anchor: `evidence_add` accepts an optional `sessionId` + `eventRange` anchor (validated loud), stored in the ledger, rendered in Appendix B, and registered in the manifest and `verification.jsonl`. Session-anchored evidence verifies honestly as `unverified` with the note `会话锚定证据需人工回查会话日志` (no fabricated verifiability).

### Changed

- `VerdictStatus` is now five states (`verified`/`unverified`/`insufficient`/`contradicted`/`disproven`); `projectFrozenVerdict` keeps the frozen three-state `AssembleReportResult` surface unchanged (`insufficient` → `unverified`, `disproven` → `contradicted`).

### Deviations

Explicitly not implemented (and why):

- **(a) Online three-source cross-validation (Crossref / Semantic Scholar / OpenAlex)** — this repository performs no direct network access; a lookup would ride `ctx.web` and therefore depend on the host's web providers. The offline deterministic re-audit already covers the anti-fabrication mainline, so the online cross-check was deliberately left out.
- **(b) Interactive evidence-ledger Slot UI** — a visual ledger panel needs a new client-side surface and packaging changes; it is out of scope for this batch.
- **(c) Zotero literature-library integration** — depends on an external application protocol.
- **(d) Lean 4 / formal-verification channel** — a heavy, domain-specific asset outside this plugin's scope.

## [0.1.4] - 2026-08-23

### Added

- Close the §2.32 "confirm or add" checklist items with executable assertions (no functional change): a tool triple-interface suite (U2 — parameter schema + canonical output schema + content-block render for `evidence_add` / `research_report` / `ledger_query`), a Loader-level `maxEvidencePerReport` out-of-range negative (U4), a dispose test proving the service and all three tools unregister on unmount (C1), a `FETCH_TIMEOUT` path test over the real `ctx.web` seam (U5/U6), and a frozen `CitationCheckRequest` boundary assertion in the `dsh-data-quality` bridge suite (cross-plugin bridge).

### Changed

- Confirm the frozen `CitationCheckRequest` / `CitationCheckResult` block is byte-identical to the real `dsh-data-quality` Service Definition (already gated byte-for-byte by `scripts/verify-frozen-contract.mjs`).

## [0.1.3] - 2026-08-22

### Changed

- Upgrade the `@deepseek-ai/dsh-*` peer family from `0.1.0-rc.8` to `0.1.1-rc.2`: devDependencies pin `0.1.1-rc.2` exactly, peerDependencies stay `>=0.1.0-rc.8 <0.2.0`, and the compat workflow pins the rc.2 family. No plugin API surface changed — the adaptive session-event mirror still applies, because the live `Session.append` still exposes no `ignorable` option and `research-report/*` events remain outside the host's `KNOWN_SESSION_EVENT_TYPES` (the ledger journals stay the durable source of truth).
- The five-language READMEs, `AGENTS.md`, and `THIRD_PARTY_NOTICES.md` now document the `0.1.1-rc.2` peer family.

## [0.1.2] - 2026-08-21

### Changed

- Upgrade the `@deepseek-ai/dsh-*` peer family from `0.1.0-rc.6` to `0.1.0-rc.8`: devDependencies pin `0.1.0-rc.8` exactly, peerDependencies widen to `>=0.1.0-rc.8 <0.2.0`, and the pnpm workspace catalog plus the compat workflow pin the rc.8 family. No plugin API surface changed — the adaptive session-event mirror still applies, because the rc.8 live `Session.append` exposes no `ignorable` option and `research-report/*` events remain outside the host's `KNOWN_SESSION_EVENT_TYPES` (the ledger journals stay the durable source of truth).
- The five-language READMEs, `AGENTS.md`, and `THIRD_PARTY_NOTICES.md` now document the `0.1.0-rc.8` peer family.

## [0.1.1] - 2026-08-19

### Fixed

- `dshWorkshop` manifest conformance for OMDSH Workshop intake: permission token `network:ctx-web-only` (schema-safe, no dots) and capability kind `service` (enum).
- Release workflow now publishes to npm with provenance (`npm publish --access public --provenance`); the 0.1.0 tarball predates this fix, so provenance applies from the next release.

## [0.1.0] - 2026-08-19

### Added

- Content-addressed evidence ledger (`<ledgerRoot>/objects/<sha256>` + JSONL journals for evidence, claims, and verdicts): same-content dedupe, immutable snapshots, and read-time re-hashing that flips tampered or deleted objects to `integrity: tampered`/`missing`.
- `ctx.researchReport` service seam (Service Definition / local Provider / tool Consumers in one package) with the byte-frozen `assemble(request)` contract for sibling plugins, gated by `scripts/verify-frozen-contract.mjs`.
- Byte-level claim verification: number and quote literals must be locatable verbatim in the bound snapshots; absent claimed values whose label appears with a different snapshot value verdict `contradicted`; optional numeric cross-checks bridge to `ctx.dataQuality.verifyCitations` when that sibling plugin is mounted.
- Versioned sealed reports under `<reportRoot>/<slug(topic)>/<YYYYMMDD-HHmmss>/` (`report.md` + `manifest.json`), sealed by the manifest SHA-256, with visible `[未核实]` / `[与证据矛盾]` body markers and a complete Appendix A verification table.
- Model tools `evidence_add` (inline / workspace-file / URL-via-`ctx.web` capture), `research_report` (assemble + seal; `gather: true` candidate round that never auto-assembles; `background: true` over `ctx.jobs`), and `ledger_query` (read-only bindings/verdicts with live integrity).
- Typed `research-report/evidence`, `research-report/verify`, and `research-report/seal` session events (declared via `SessionEventMap` merging; appended adaptively only when the host build knows the types, since rc.6 has no `ignorable` marker or plugin event-registration surface — the ledger journals remain the durable source of truth).
- Fail-loud Schemastery config (`enabled`, `ledgerRoot`, `reportRoot`, `maxEvidenceBytes`, `maxEvidencePerReport`, `fetchTimeoutMs`), real `Context`/`Session`/`ToolRuntime`/`LocalJobRegistry`/`WebRuntime` vitest coverage against the 0.1.0-rc.6 peers, a keyless fixture end-to-end flow including the tamper→contradicted path, and a real Loader composition suite over the built entry.
