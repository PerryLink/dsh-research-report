<div align="center">

<img src="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-tool-card-2026-12-13.png" width="100%" alt="dsh-research-report real tool-result card: the research_report call expanded in the DeepSeek Harness Web UI, showing its input arguments and the tool's genuine sealed research-report result (`report sealed` plus the SHA-256 seal of `manifest.json`; 1 claim verified and bound to 1 immutable evidence snapshot; the report directory is versioned by topic and timestamp)">

<sub>Real screenshot (2026-12-13, DSH <code>dsh-v0.3.0-rc.1</code>): the Web UI rendering of the <code>research_report</code> tool result — the input is the repo's committed fixture `fixtures/market-size.md` (the fictional test snapshot) and the output is the tool's genuine sealed research-report result (`report sealed` plus the SHA-256 seal of `manifest.json`; 1 claim verified and bound to 1 immutable evidence snapshot; the report directory is versioned by topic and timestamp). The session is a fixture built from the real tool output and loaded by the host, not a mockup.</sub>

# dsh-research-report

Current version `0.5.3`.

**Ship a report whose every claim anyone can re-check offline on their own machine — change one byte of any manifest-listed sealed file and the seal hash stops matching.**

A verifiable research-report engine for DeepSeek Harness: claims bind to immutable evidence snapshots, numbers and quotes are checked byte-for-byte, and the result is sealed into a versioned report directory whose seal is the SHA-256 of, `manifest.json`.

Last verified on DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

[Install](#three-step-setup) · [Configuration](#configuration) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2--0%20%3C0.4.0--0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibility)
[![npm](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?style=flat-square&labelColor=2B3245)](#compatibility)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-research-report?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/PerryLink/dsh-research-report/badge)](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report)
[![DSH Market](https://img.shields.io/badge/DSH_Market-listed-4B67B4?style=flat-square&labelColor=2B3245)](https://dsh.market/)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-research-report)

```sh
dsh plugin --profile <name> add dsh-research-report
```

</div>

<sub>Community plugin, not affiliated with DeepSeek. Canonical repository: <https://github.com/PerryLink/dsh-research-report> (Gitee is a mirror).</sub>

## What it is

Give the model a topic and a set of sources, and `dsh-research-report` binds every claim to immutable evidence snapshots, checks the numbers and quotes byte-for-byte, then seals the result into a versioned report directory anyone can re-check independently. By default the directory holds `report.md`, `manifest.json`, the audit journals, and the bound evidence text under `evidence/<sha256>`; `manifest.files` lists every sealed file, and `dsh-research-verify` can recompute and re-check claims without mounting the plugin or the workspace ledger. It deliberately ships no deep-research loop: retrieval runs over `ctx.web`, long runs over `ctx.jobs`, and planning and synthesis stay with the model or an upstream plugin.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-flow-v5-light.svg" width="100%" alt="dsh-research-report structure: panel 1 is the content-addressed evidence ledger (capture, sha256, objects snapshot, four JSONL journals); panel 2 is the per-claim verdict comb (integrity, binding, literal location; five verdicts, first match wins, written back to the ledger); panel 3 is the sealed report directory (report.md and the two audit journals fold into manifest.json, whose SHA-256 is the seal); the rail underneath is the out-of-workspace dsh-research-verify binary">
</picture>

## Three-step setup

1. **Install** (pick one channel):

   ```sh
   # npm channel (published releases)
   dsh plugin --profile web add dsh-research-report
   # git channel (latest main; equivalent to git+https://github.com/PerryLink/dsh-research-report.git)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   # tarball channel: pnpm pack in this repo, then
   dsh plugin --profile web add ./dsh-research-report-<version>.tgz
   ```

   Both online channels install the bundle row (see [`cordis.patch.yml`](cordis.patch.yml)) into the profile's `dsh.profile.bundles` stack; **restart to take effect**.

2. **Minimal config** (defaults are usable; relative roots resolve against the harness working directory):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Verify it mounts**:

   ```sh
   dsh --profile web --dump-config | grep dsh-research-report
   ```

   Then run the minimal loop in a session and re-check the seal with the CLI:

   ```text
   evidence_add({ origin: "docs/market.md", title: "Market snapshot" })   # → ev-1a2b3c4d5e6f
   research_report({ topic: "...", sections: [...], claims: [...], evidenceRefs: ["ev-1a2b…"] })
   ledger_query({ claimId: "c1" })                                        # bindings + verdict
   ```

   ```sh
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   ```

**Uninstall**: `dsh plugin --profile web remove dsh-research-report` (or remove the row from the profile patch).

<details>
<summary>Install from the DSH Desktop market</summary>

Every PerryLink plugin is listed in the built-in DSH Desktop market: **Market → Sources → Add source → paste** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ select**. Installation still requires the market's npm identity check and your confirmation.

</details>

## Core capabilities

Four things carry the trust: evidence is immutable, checks are recomputable, provenance is labelled honestly, and gaps are never hidden.

- **Evidence ledger** — a content-addressed snapshot store (`<ledgerRoot>/objects/<sha256>` + JSONL journals). The same content is stored exactly once; snapshots are immutable; every read recomputes the hash, so tampering or deletion is detected instead of trusted.
- **Honest provenance** — caller-supplied `content` is recorded as `originUnverified`: the ledger proves those bytes have not changed, **not** that they came from the stated `origin`. Bytes captured by this package (a `ctx.web` fetch or a workspace file read) are recorded as `originVerified`. The difference appears in the verdict note, Appendix B, and the machine check — never relabelled as a verified source.
- **Claim ↔ evidence binding** — claims register with the evidence ids they rely on; the ledger keeps the binding and every verification verdict (latest wins).
- **Byte-level verification** — every number and quoted span in a claim must be locatable verbatim in the bound snapshots. No bound evidence, or no checkable literal, marks the claim `unverified`; bound evidence that cannot confirm or deny the claimed literals marks it `insufficient`; a label whose snapshot value differs marks it `disproven` — even when the claimed value also occurs elsewhere under another label; tampered/missing snapshots mark it `contradicted`. No semantics, no embeddings — auditable byte checks.
- **Optional numeric bridge** — when a claim cites a structured workspace dataset (CSV/JSON) and `dsh-data-quality` is mounted, citations are cross-checked with tolerances through its frozen `verifyCitations` contract; a dataset mismatch disproves the claim.
- **DOI evidence (zero network)** — DOI origins are validated deterministically (`10.xxxx/xxxx` structure, a prefix whitelist, and a DOI character set); invalid DOIs fail loud. Optional journal/year metadata is accepted, and `requireJournalMetadata` gates academic DOI evidence only when enabled.
- **Versioned, self-contained sealed reports** — `<reportRoot>/<slug(topic)>/<YYYYMMDD-HHmmss>/` holds `report.md`, `manifest.json`, `verification.jsonl`, `disconfirmation.jsonl`, and by default the bound evidence text under `evidence/<sha256>`. The seal hash is the SHA-256 of the manifest; the manifest carries the report hash, every evidence hash, each audit-journal hash, and a `files` list with hash + byte length for every sealed file. The verifier rejects any file in the report directory outside that list and the known post-seal artifacts.
- **Pre-delivery re-audit & seal interception** — before sealing, every bound claim is re-verified offline and journaled to `verification.jsonl`; verdict drift, tampered/missing bound evidence, or a journal serialization failure blocks the seal (fail loud, no tunable).
- **Falsification ledger** — every contradicted or disproven claim is recorded in `disconfirmation.jsonl` (claim + evidence references + reason) and listed in the report's falsification-log appendix.
- **Negative knowledge** — a disproven claim is remembered by its content hash (`disproofs.jsonl`); the same text re-reported against unchanged evidence is forced back to `disproven` and only re-verifies once the evidence changes.
- **Read-only verifier loop** — after sealing, a deterministic `verifySealedReport` fallback (zero network, zero model) recomputes the seal and audit hashes and re-checks every claim, writing the machine check to `verifier-note.md`; when `ctx.jobs` is mounted a read-only verifier job re-runs the same deterministic check (it is not a model review).
- **Session-anchored evidence** — with a `sessionRef` (`sessionId` + `eventRange`), omitting `content` makes the optional `ctx.sessionQuery` resolve the range into a versioned deterministic text projection; inline content must appear verbatim in that projection. The verified projection is a normal evidence snapshot and claims over it can verify. Without `sessionQuery`, inline content is required and the anchor remains honestly `unverified` for manual session-log review.
- **Session-scoped storage** — relative `ledgerRoot`/`reportRoot` resolve against the calling session's workspace root at call time, so DSH Desktop and multi-workspace sessions do not share one profile-level ledger.
- **Structured claims** — optional `quantity`, `range`, `relation`, and `derived` annotations are validated, stored in the ledger and manifest, and checked against the claim text and bound evidence in addition to the byte-level text check.
- **Original source files** — `evidence_add` can preserve a workspace file's exact bytes in `ledger/blobs/<sha256>` and seal its `sourceFile` metadata while claims bind a caller-supplied text projection. A source without a text projection fails closed.
- **Optional external signature** — a configured Ed25519 private key produces a detached `signature.json` over the exact manifest bytes; the private key stays outside the report. `dsh-research-verify --public-key` verifies it without changing the deterministic seal.
- **Optional advisory review** — a post-seal one-shot `ctx.llm` job can write `advisory-review.json` using the captured session model route. It is clearly non-authoritative and never enters the manifest, verdicts, seal, or deterministic `ok`.
- **Human and browser surfaces** — `/research-report list|latest|verify|trail` works through optional `ctx.commands`, and the optional `client.js` browser half replaces the `research_report` result row with a localized card showing the seal prefix, verdict counts, and clickable deliverable paths.
- **Honest gaps** — unverified, insufficient, contradicted, and disproven claims keep a visible marker in the report body and are listed in Appendix A. Nothing is silently passed.
- **No deep-research loop** — retrieval orchestration is deliberately reused: `ctx.web` for search/fetch, `ctx.jobs` for long runs. Planning and synthesis stay with the model (or an upstream plugin).

### Tool surface

- **`evidence_add({ origin, content?, title?, sessionRef?, sourceFile? })`** — register one evidence snapshot. With `content` the text is stored verbatim and marked `originUnverified`; without it a URL origin is fetched through `ctx.web`, a workspace-relative path is read (reads never escape the workspace), or a `sessionRef` range is projected through `ctx.sessionQuery`. `sourceFile` additionally preserves the original workspace bytes in the ledger blob CAS and requires a text projection. Returns the evidence id, SHA-256 hash, provenance, source-file metadata, and session-anchor status.
- **`research_report({ topic, title?, sections, claims, evidenceRefs, gather?, depth?, background? })`** — assemble and seal a report: validate (unregistered claim references are rejected loudly), verify every claim, render `report.md` with visible markers and inline claim/evidence references, write the manifest + file list, and return the seal hash. Claims accept the optional structured annotations. `gather: true` runs ONE search round over `ctx.web` and returns captured candidate evidence plus an explicit gap list — it never auto-assembles. `background: true` returns `{ kind: 'background', jobId }` over `ctx.jobs`. The result names the bundle, optional signature, and optional advisory file when present.
- **`research_trail({ limit?, format? })`** — read-only claim → evidence → verdict trail: joins registered claims with their evidence and stored verdicts, marks claims with no resolvable evidence as **unbound**, lists dangling evidence ids, and returns Markdown for a reviewer plus structured rows. No new storage, no verdict changes.
- **`ledger_query({ claimId? | evidenceId? })`** — read-only binding/verdict queries; evidence is re-hashed on read so a tampered or missing snapshot is reported explicitly. With no id, returns a ledger summary.
- **`/research-report list|latest|verify|trail`** — optional human command entry points (no model turn) over the session report root and ledger.
- **`ctx.researchReport.assemble(request)`** — the frozen service surface for sibling plugins (see `src/service.ts`; gated byte-for-byte by [`scripts/verify-frozen-contract.mjs`](scripts/verify-frozen-contract.mjs)). The provider's additive `addEvidence` / `verifyClaim` / `getEvidence` / `readEvidenceContent` / `getClaim` / `listEvidence` / `listClaims` / `summarize` methods accept an optional calling `Session` for the same session-scoped roots and report `apiVersion: 2` for that additive surface.

### Examples

![dsh-research-report: illustrative terminal-output render](https://raw.githubusercontent.com/PerryLink/dsh-research-report/main/docs/assets/dsh-research-report-demo.gif)

*Illustrative mockup: animated frames rendered from the real command output in this repository (not a screenshot).*

These are the plugin's real entry points; install once, then call one.

**Detailed example**

**Command**

~~~sh
research_report({
  topic: "示例行业概览",
  sections: [{ heading: "市场规模", paragraphs: [{ text: "2025 年全球示例行业市场规模为 1,280 亿元。", claimIds: ["c1"] }] }],
  claims: [{ id: "c1", text: "市场规模为 1,280 亿元", evidenceIds: ["ev-5dc0a84d0e48"] }],
  evidenceRefs: ["ev-5dc0a84d0e48", "ev-c6cf024e0916", "ev-61f8f4533cb7"]
})
~~~

**Output**

~~~text
report sealed: /tmp/rr-test-4U2mlF/reports/示例行业概览/20261019-124904
seal (sha256 of manifest.json): 5c85c97597096ced281ca191d7abaaf7434f18b397d35ac81c31aa364a3b12f9
claims: 1 verified / 0 unverified / 0 contradicted / 0 insufficient / 0 disproven (of 1); evidence bound: 3
~~~

*Observed from `README.md:112-118,150; test/index.spec.ts:166-177; src/tools/research-report.ts:170-175`*

**Failure branch**

**Input**

~~~text
{"topic":"probe","sections":[{"heading":"Growth","paragraphs":[{"text":"Growth was 42%.","claimIds":["c1"]}]}],"claims":[{"id":"c1","text":"Growth was 42%.","evidenceIds":[]}]}
~~~

**Output**

~~~text
edge-case (no throw): isError=false; kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; counts={"verified":0,"unverified":1,"contradicted":0,"insufficient":0,"disproven":0}; evidenceCount=0; report.md marker=Growth was 42%. [未核实]
~~~

*Observed from `plugins/dsh-research-report/src/verify.ts:173-175 (unverified verdict); plugins/dsh-research-report/src/assemble.ts:209-220 (visible mark); plugins/dsh-research-report/README.md:87 (honest gaps); exercised through plugins/dsh-research-report/test/harness.ts`*

**Brief examples**: `research_report` · `ledger_query` · `research_trail`

### dsh-research-verify CLI

The standalone binary (bundled as `lib/cli.js`, zero `@deepseek-ai` imports) audits any sealed report directory without mounting the plugin:

```sh
dsh-research-verify --report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json|sarif]
```

- `--report <dir>` — the sealed report directory (`manifest.json` + `report.md` + the audit journals + the default `evidence/` bundle; optional post-seal `verifier-note.md`, `signature.json`, `advisory-review.json`).
- `--seal <sha256>` — the expected seal hash to compare the recomputed manifest hash against. Omitted = the recomputed hash is reported without comparison.
- `--ledger <dir>` — the evidence ledger root (`objects/<sha256>` + `index.jsonl` + `blobs/<sha256>`). Self-contained reports re-check claims without it; it is needed for legacy/hash-only reports and for checking preserved source blobs. Omitted and not self-contained = claim re-checks are skipped honestly.
- `--public-key <pem>` — verify the detached `signature.json` Ed25519 attestation over the exact manifest bytes. Signature/advisory results are reported separately and never change the deterministic `ok`.
- `--format` — `json` (default) or `sarif` (SARIF 2.1.0).

It recomputes the seal hash (SHA-256 of `manifest.json`), the `report.md` and audit-journal hashes, the manifest file list, and the byte-level + integrity check for every claim, then exits non-zero when any performed deterministic check fails. The JSON and SARIF outputs also list `originUnverified` evidence, unexpected files, preserved-source problems, and the separate signature/advisory summaries. The same `verifySealedReport` / `buildVerificationReport` / `renderSarif` / `renderVerificationJson` functions are exported for library use.

## Configuration

All tunables are Schemastery `Config` fields; invalid values fail the profile load loudly. Relative `ledgerRoot`/`reportRoot` resolve against the calling session's workspace root at call time (falling back to the launch cwd); absolute roots stay host-level. `cordis.patch.yml` documents each key inline.

Most-used keys:

| Key | Default | Meaning |
| --- | --- | --- |
| `enabled` | `true` | Master switch; `false` mounts nothing. |
| `ledgerRoot` | `.research-ledger` | Evidence-ledger directory (objects + JSONL journals). |
| `reportRoot` | `research-reports` | Sealed-report root (versioned per topic and timestamp). |
| `workspaceRoot` | *(host session working directory)* | Root for workspace-path evidence; defaults to the session working directory, then the harness cwd. |
| `maxEvidenceBytes` | `2097152` | Hard cap on one evidence snapshot's UTF-8 bytes. |
| `maxEvidencePerReport` | `200` | Hard cap on evidence items bound into one report. |
| `includeEvidence` | `bound` | Copy bound evidence text into `evidence/<sha256>` in the sealed report; `none` keeps reports hash-only. |

<details>
<summary>Full configuration table (16 keys)</summary>

| Key | Default | Meaning |
| --- | --- | --- |
| `enabled` | `true` | Master switch; `false` mounts nothing. |
| `ledgerRoot` | `.research-ledger` | Evidence-ledger directory (objects + JSONL journals). |
| `reportRoot` | `research-reports` | Sealed-report root (versioned per topic and timestamp). |
| `workspaceRoot` | *(host session working directory)* | Root for workspace-path evidence; defaults to the session working directory, then the harness cwd. |
| `maxEvidenceBytes` | `2097152` | Hard cap on one evidence snapshot's UTF-8 bytes. |
| `maxEvidencePerReport` | `200` | Hard cap on evidence items bound into one report. |
| `fetchTimeoutMs` | `20000` | Deadline (ms) for one `ctx.web` fetch during capture. |
| `requireJournalMetadata` | `false` | When true, DOI-typed evidence must carry a journal name and publication year at registration (fails loud otherwise). |
| `includeEvidence` | `bound` | Copy bound evidence text into `evidence/<sha256>` in the sealed report; `none` keeps reports hash-only. |
| `maxBundleBytes` | `67108864` | Hard cap on the total sealed-file bytes of one report (including bundled evidence). |
| `maxSourceFileBytes` | `16777216` | Hard cap on one preserved original source file's bytes. |
| `signingKeyPath` | `""` (or `DSH_RESEARCH_REPORT_SIGNING_KEY_PATH`) | Optional Ed25519 PEM private key; when set, sealing writes detached `signature.json`. The key is never copied into the report. |
| `advisoryEnabled` | `false` | Optional non-authoritative model review after sealing; writes `advisory-review.json` and sends report content through `ctx.llm`. |
| `advisoryTimeoutMs` | `60000` | Deadline (ms) for one advisory model call. |
| `advisoryMaxInputBytes` | `65536` | Byte cap for the advisory prompt. |
| `advisoryMaxOutputTokens` | `512` | Output-token cap for one advisory call. |

</details>

Example override in your profile patch:

```yaml
- insert:
    - id: dsh-research-report
      name: dsh-research-report
      config:
        reportRoot: research-reports/acme
        maxEvidencePerReport: 100
        requireJournalMetadata: true
```

## FAQ

<details>
<summary>Where do the ledger and reports actually live? What happens if I delete them?</summary>

Both sit under the configured roots: `ledgerRoot` (default `.research-ledger`) and `reportRoot` (default `research-reports`), resolved against the calling session's workspace root at call time when relative. Snapshots are content-addressed and immutable, and the same content is stored only once; delete or rewrite an object and the next read's hash check fails, the claims bound to it verify as `contradicted`, and `ledger_query` reports `integrity: missing`/`tampered` — nothing is quietly treated as fine.

</details>

<details>
<summary>What happens without a fetch provider? Does it degrade silently?</summary>

Never silently. The shipped `dsh-base` mounts `web-fetch-http` (`fetchProvider: http`); if a composition has no usable fetch provider, URL capture still fails loud (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`). The default HTTP provider does not restrict private destinations: deployments that need that must use network confinement or a `tools/pre-execute` policy covering `evidence_add` and `research_report`, not only `web_fetch`. Search-based `gather` lists the uncaptured sources in the gap list and never fabricates evidence or auto-assembles a report.

</details>

<details>
<summary>Does it conflict with dsh-data-quality?</summary>

No. `ctx.dataQuality` is optional and is looked up with `ctx.get` at call time — never injected. When present it cross-checks dataset citations through its frozen `verifyCitations` contract; when absent that path is skipped honestly. This plugin registers no waterfall listeners at all.

</details>

<details>
<summary>How big is the performance overhead?</summary>

Deterministic verification is pure byte work: no network, no model calls, linear in the number and quote literals of a claim and the size of the bound snapshots. The pre-seal re-audit is the same deterministic work repeated. Evidence capture is bounded by `fetchTimeoutMs` (default 20000 ms); long reports can run with `background: true` over `ctx.jobs`. Optional advisory review (default off) is the only path that calls a model, and it runs as a separate non-authoritative job.

</details>

<details>
<summary>Why does my paraphrased claim verify as unverified?</summary>

That is the byte-level design at work: the built-in check locates number and quote literals, and cannot judge semantic equivalence across a rewrite. See the first entry under Known limitations — auditable beats clever.

</details>

## Security boundaries

- **Tamper-evidence by construction** — every snapshot read recomputes SHA-256 against the index; a mismatch verifies the bound claims `contradicted` and `ledger_query` reports `integrity: tampered`/`missing`.
- **Provenance boundary** — content addressing proves "these bytes did not change", not "these bytes came from this `origin`". Only bytes captured by this package (ctx.web fetch or workspace read) are `originVerified`; inline content is `originUnverified` and is labelled as such in the verdict, appendix, and machine check. Do not read it as a verified source.
- **Workspace confinement** — local evidence reads resolve against the workspace root and refuse escapes (both sides are `path.resolve`d before comparison).
- **Fail-loud configuration** — invalid bounds throw at mount; unregistered claim references, unknown evidence ids, and id/content conflicts throw at assemble.
- **No credential handling, no hidden network** — URL capture rides `ctx.web` (provider selection and error taxonomy stay with the deployment). Optional advisory review uses the already-configured `ctx.llm` route and sends the report draft/claim summary to that provider only when explicitly enabled; the secret signing key is only read from its configured path and never copied into the report. The default DSH HTTP provider does not restrict loopback, private-network, or cloud-metadata destinations; to restrict them, use network confinement or a `tools/pre-execute` policy covering `evidence_add` and `research_report`, not only `web_fetch`.
- **Reversible registrations** — every contribution goes through `ctx.effect()` / `register()`, so uninstall and hot reload are clean.

## Permissions & data

`dsh-research-report` consumes only public seams: `ctx.tools`, `ctx.systemPrompt`, and optionally `ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` / `ctx.workingDirectory` / `ctx.agents` (looked up with `ctx.get` at call time, never injected). It writes only inside the configured ledger and report roots (session-scoped when relative; root dirs default to workspace-local), reads workspace files only inside the workspace, and reaches the network through the harness web seam; the only model call is the explicitly enabled advisory review through `ctx.llm`. Evidence snapshots, preserved source blobs, and claim registrations are immutable; verdicts are append-only.

- **Permissions declared in the manifest**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none` (see the `dshWorkshop` block in `package.json`).
- **Session events**: the plugin declares `research-report/evidence`, `research-report/verify`, and `research-report/seal`, but DSH persistence only knows its repository-generated event set and has no external event-name registration surface. The ledger journals are the sole authoritative durable record (see Known limitations).
- **Telemetry**: none. This plugin adds no analytics, has no hosted account, and sends no data to PerryLink (see [PRIVACY.md](PRIVACY.md)).

## Known limitations

- **Byte-level, not semantic** — the built-in check locates number/quote literals verbatim; paraphrased claims without a checkable literal verify as `unverified`, and a label whose snapshot value differs reads `disproven` — even when the claimed number also appears under another label, presence alone no longer short-circuits to `verified`. This is a deliberate v1 choice (auditable beats clever).
- **Origin truth cannot be reconstructed offline** — `originUnverified` evidence proves only that its bytes are unchanged. `originVerified` must be established at first registration by a ctx.web fetch or workspace read; registering identical content again reuses the existing record (a later capture does not silently upgrade the provenance marker).
- **The seal is self-issued unless you distribute an external public key.** `sealHash` is only the SHA-256 of `manifest.json`: it shows the manifest and listed sealed files have not changed, not who sealed it or when. The optional Ed25519 `signature.json` binds the manifest bytes to a configured key, but it becomes a trust anchor only when the matching public key reaches the verifier through an independent channel. Third-party timestamps and transparency logs are out of scope; pass `--seal` and/or `--public-key` from an independently trusted channel if you need an external reference.
- **Post-seal artifacts are outside the seal** — `verifier-note.md`, `signature.json`, and `advisory-review.json` are written or appended after sealing. The manifest file list requires every sealed file and rejects unregistered files, except these known post-seal artifacts. Advisory findings are model opinion only; they never change a verdict, the manifest, or `ok`.
- **Zero-claim reports verify vacuously.** The verifier re-checks only the claims present; a sealed report with no claims reports `claimsChecked: 0` and can still return `ok: true` when the hashes and sections match. Treat `claimsChecked: 0` as “nothing was checked”, not as positive assurance; without an independently trusted expected seal, a self-consistent rewrite is not detectable.
- **Out-of-tree session events never reach the host log** — DSH 0.3.0-rc.4's `KNOWN_SESSION_EVENT_TYPES` contains only in-repository types; downstream plugin events are outside it by construction, event-name registration was rejected, and the internal `appendPluginRecord` is restricted to in-repository experimental packages. The `research-report/*` events therefore do not persist in a normal external installation; the ledger journals are always the durable source of truth.
- **The default HTTP provider does not restrict private targets** — the shipped `dsh-base` mounts `web-fetch-http`, whose HTTP provider reaches loopback, private-network, and cloud-metadata addresses; restricting it requires network confinement or a `tools/pre-execute` policy covering `evidence_add` and `research_report`.
- **Local-only execution host** — the four file-backed tools intentionally omit `host`, so a remote exec-host target is rejected by the DSH tool pipeline before dispatch; a service/command call that observes a remote session selection fails with `REMOTE_HOST_UNSUPPORTED`. The plugin does not write ledgers or reports on a remote machine.
- **Optional services change the surface** — session anchors require `ctx.sessionQuery` (otherwise inline content + manual review); `/research-report` requires `ctx.commands`; advisory review requires `ctx.llm` plus `ctx.jobs` and a captured session/agent model route. Absent services fail closed or produce an explicit skipped advisory file.
- **Preserved source blobs stay in the ledger** — `sourceFile` bytes live in `<ledgerRoot>/blobs/<sha256>` and are not copied into the report directory by default. Claims still bind the required text projection; verifying the original blob needs the ledger (or `--ledger` in the CLI). There is no built-in PDF/Office/image text extractor: the caller supplies the projection.

## Interoperability with other DSH plugins

This plugin does not contend structurally for another plugin's resources:

- **One service key, `ctx.researchReport`** — provided by the Service Definition in `src/service.ts`; no second service key is registered.
- **No waterfall listeners** — the plugin registers no `ctx.on()` listener, so it takes part in no ordering-sensitive event chain; if one is ever added, the allow/passthrough branch MUST call `next()`.
- **No HTTP routes; one optional browser result card** — the repo has no `webServer` prefix. `client.js` is an optional DSH client module that registers only the keyed `tool.call.toolview` result card for `research_report`; it adds no server routes and no agent tools.
- **The patch layer only inserts its own row** — the bundle patch inserts `dsh-research-report` and never overrides a built-in row's `config`.
- **Optional siblings are looked up on demand** — `ctx.web` / `ctx.jobs` / `ctx.dataQuality` / `ctx.commands` / `ctx.sessionQuery` / `ctx.llm` are resolved with `ctx.get` (or optional child injection) at call time; when missing, the affected path fails loud or writes an explicit skipped advisory/status file instead of silently taking another route.
- **Frozen contracts are gated** — `ctx.researchReport.assemble` (`src/service.ts`) and `CitationCheck*` (`src/verify.ts`) are byte-frozen blocks shared with sibling plugins, and `scripts/verify-frozen-contract.mjs` guards drift in CI.

## Compatibility

| Surface | Status |
| --- | --- |
| Harness | DeepSeek Harness `dsh-v0.3.0-rc.4` (verified 2026-12-18); `engines.dsh`: `>=0.2.2-0 <0.4.0-0`; DSH peer package ranges are in `package.json`. |
| Node | `^24.22.3 \|\| >=26.13.1`, ESM only (`"type": "module"`) |
| Platforms | Anywhere DSH runs (host tools + optional browser result card; network is reached through `ctx.web`, and optional advisory review through `ctx.llm`) |
| Model | Text models fully supported; deterministic verification is byte comparison and needs no model. Optional advisory review uses the captured session model route. |

Peer dependencies: `@deepseek-ai/cordis ^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery ^3.18.5-alpha.1 || ~3.20.0-alpha.3`, plus `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-system-prompt`, `@deepseek-ai/dsh-web`, `@deepseek-ai/dsh-jobs`, and the optional `@deepseek-ai/dsh-commands` (ranges in `package.json`). Optional siblings (never required): `ctx.web` for capture, `ctx.jobs` for background jobs, `ctx.commands` for `/research-report`, `ctx.sessionQuery` for session anchors, `ctx.llm` for advisory review, `ctx.dataQuality` for dataset citation cross-checks.

Release history note: npm skipped `0.4.8`–`0.4.12` while GitHub tags/releases existed; those versions are not retroactively published. `0.5.0` was the P0–P3 feature release; `0.5.3` is the current release.

## Ecosystem & quality

- [Gitee mirror](https://gitee.com/perrylink/dsh-research-report) (sync mirror; GitHub is canonical)
- [dshfind plugin page](https://dshfind.com/plugins/PerryLink/dsh-research-report) (installs and ranking)
- [OpenSSF Scorecard report](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) (driven by [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml))
- [dsh-plugin-doctor verification report](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章)
- [DSH Market](https://dsh.market/) (listed)
- **1024 store channel**: `npm i -g dsh1024` once, then `dsh1024 plugin --profile web add dsh-research-report` (counts toward the [deepseek1024.com](https://deepseek1024.com) install ranking)
- [Ecosystem knowledge base](https://perrylink.github.io/dsh-plugin-guide/) — measured data, not marketing: plugin development guide · plugin-selection data · maintenance criteria

## Development

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts
pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile
pnpm pack
```

- `typecheck` resolves `@deepseek-ai/*` through the installed 0.3.0-rc.4 peers; `typecheck:ci` clears `skipLibCheck` and enables `verbatimModuleSyntax` against the published types. Both must stay green.
- Tests use the real `Context`/`Session`/`ToolRuntime`/`LocalJobRegistry`/`WebRuntime` from the 0.3.0-rc.4 peers; only network backends are scripted providers registered through the real `ctx.web` registries.
- Release: `node scripts/release.mjs <x.y.z>` (bumps, stamps CHANGELOG, re-runs the gate, commits + tags; never pushes).

The README hero is now a **real tool-result-card screenshot**, `docs/assets/dsh-research-report-tool-card-2026-12-13.png`: `research_report` was run for real on the repo's committed fixture `fixtures/market-size.md` (the fictional test snapshot) (locally executing `tool.execute()` + `tool.output.render()`; inputs and provider answers come from the repo's test fixtures or bundled resources, and the input construction is recorded in the neighbouring `capture.json`); its output was turned by `make-session.mjs` into a host-validated v4 session fixture, rendered by the DSH dsh-v0.3.0-rc.1 Web UI in an isolated `DSH_HOME`, and captured with Playwright (2026-12-13; capture pipeline: [`00-live/fleet-2026-12-13/assets/toolview-capture/README.md`](https://github.com/PerryLink/deepseek-community-hub/blob/main/00-live/fleet-2026-12-13/assets/toolview-capture/README.md)). The generated older hero, flow and demo images stay in `docs/assets/` for external links and remain illustrative mockups.

- README images are generated programmatically by [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Python + Pillow): the raster banner is `docs/assets/dsh-research-report-hero-{zh,en}-{light,dark}.webp` (1440×576) and the hand-written structure diagram is `docs/assets/dsh-research-report-flow-v5-{light,dark}.svg` (1100×660), safe to re-run, shared by all five languages.

Directory layout:

| Path | Contents |
| --- | --- |
| `src/index.ts` | Function-plugin contract (`name`/`inject`/`Config`/`apply`, no default export) |
| `src/service.ts` | `ctx.researchReport` Service Definition + the byte-frozen `assemble` contract block |
| `src/ledger.ts` | The content-addressed evidence ledger (objects + JSONL journals, re-hash on read) |
| `src/verify.ts` | The byte-level checker + the frozen `CitationCheck*` bridge types |
| `src/assemble.ts` | Pure assembly: request validation, `report.md` rendering, deterministic `manifest.json`, seal |
| `src/gather.ts` | Capture (`ctx.web` / workspace files) and the `gather` candidate round |
| `src/tools/` | The three consumers: `evidence_add`, `research_report`, `ledger_query` |
| `test/` | vitest over the real host runtime; only network backends are scripted providers |
| `fixtures/` | Three local documents covering the evidence → seal → tamper → contradicted flow |

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `cordis`, `research`, `evidence-ledger`, `verifiable-report`, `audit`, `citation-verification`

## Family & thanks

This project is part of the DeepSeek Harness plugin family from [PerryLink](https://github.com/PerryLink) (all Apache-2.0). If it is useful, **a star helps the next person find it** — nothing is gated behind it.

- [@PerryLink](https://github.com/PerryLink) — original author and maintainer: plugin architecture, evidence ledger, byte-level verification, sealed reports, five-language documentation, CI and release automation.

<details>
<summary>Expand all plugins</summary>

| Plugin | Status |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 FROZEN — see the repo README |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRED — see the repo README |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 FROZEN — see the repo README |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 FROZEN — see the repo README |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 FROZEN — see the repo README |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 FROZEN — see the repo README |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** |  |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 FROZEN — see the repo README |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 FROZEN — see the repo README |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** |  |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 FROZEN — see the repo README |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** |  |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRED — see the repo README |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRED — see the repo README |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## License

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-research-report contributors

<p align="center"><sub>Apache-2.0 · Community plugin, not affiliated with DeepSeek.</sub></p>
