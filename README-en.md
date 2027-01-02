# dsh-research-report

[![npm version](https://img.shields.io/npm/v/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![CI status](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-research-report/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-research-report/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-research-report?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-research-report)
[![dshfind downloads](https://dshfind.com/api/badge/PerryLink/dsh-research-report?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-research-report?ref=badge)

**Deliver a report where every claim can be re-verified offline on any machine — change a single byte in any sealed file and the manifest SHA-256 seal breaks.**

A verifiable research-report engine for DeepSeek Harness: binds each claim to content-addressed immutable evidence snapshots, checks figures and quotes byte-for-byte, and seals the result into a self-contained versioned report directory sealed by the SHA-256 of `manifest.json`.

<!-- automd:compat -->
> Compatibility: DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `^24.22.3 || >=26.13.1` · License `Apache-2.0` · Last verified `dsh-v0.4.0-rc.1` (2026-12-24)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **28,227** (2026-08-19 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-research-report); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

```sh
dsh plugin --profile web add dsh-research-report
```

![Real tool card screenshot of dsh-research-report in DeepSeek Harness Web UI showing expanded research_report input and real sealed report output](docs/assets/dsh-research-report-tool-card-2026-12-13.png)

*Real screenshot (2026-12-13, DSH `dsh-v0.3.0-rc.1` Web UI): real `research_report` tool card on `fixtures/market-size.md` returning `report sealed`, `manifest.json` SHA-256 seal, 1 verified claim, and 1 immutable evidence snapshot.*

*Community plugin, not affiliated with DeepSeek. Canonical repository: <https://github.com/PerryLink/dsh-research-report> ([Gitee mirror](https://gitee.com/perrylink/dsh-research-report)).*

## What it is

Given a topic and sources, `dsh-research-report` binds every claim to immutable evidence snapshots, verifies numbers and quotes byte-for-byte, and seals a versioned report directory. By default, each report bundles `report.md`, `manifest.json`, audit logs, and bound evidence bytes under `evidence/<sha256>` so anyone can audit it offline with `dsh-research-verify` without mounting the plugin. Retrieval and background execution reuse the host `ctx.web` and `ctx.jobs` seams.

![dsh-research-report architecture diagram showing content-addressed evidence ledger, five-state claim verifier, sealed report manifest, and offline dsh-research-verify CLI](docs/assets/dsh-research-report-flow-v5-light.svg)

*Architecture: content-addressed evidence ledger (SHA-256 snapshots + four JSONL logs) → five-state per-claim verifier → versioned sealed report directory, audited offline by `dsh-research-verify`.*

## Quick start

1. **Install** (npm recommended; restart profile to activate):

   ```sh
   # npm channel (recommended)
   dsh plugin --profile web add dsh-research-report
   # git channel (latest main)
   dsh plugin --profile web add github:PerryLink/dsh-research-report
   ```

2. **Minimal configuration** (works out of the box; relative paths resolve against the active session workspace):

   ```yaml
   - insert:
       - id: dsh-research-report
         name: dsh-research-report
         config:
           ledgerRoot: .research-ledger
           reportRoot: research-reports
   ```

3. **Verify and uninstall**:

   ```sh
   # macOS / Linux
   dsh --profile web --dump-config | grep dsh-research-report
   # Windows PowerShell
   dsh --profile web --dump-config | Select-String dsh-research-report
   # Offline seal verification:
   dsh-research-verify --report research-reports/<topic>/<YYYYMMDD-HHmmss>
   # Uninstall: dsh plugin --profile web remove dsh-research-report
   ```

### Runtime overhead and permissions snapshot

| Dimension | Details |
|---|---|
| Mounted surfaces | 4 tools (`evidence_add`, `research_report`, `ledger_query`, `research_trail`), `ctx.researchReport` service, standalone `dsh-research-verify` CLI, and Web tool card |
| Declared permissions | `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`; zero native binaries |
| Network and telemetry | Public fetches via `ctx.web`; optional advisory review (off by default) via `ctx.llm`; DOI and seal verification are zero-network; zero telemetry — see [PRIVACY.md](PRIVACY.md) |
| Performance and cost | Byte-level checks, disconfirmation ledger, and pre-seal re-audit are purely local and deterministic with zero extra model calls by default |

### Install from DSH Desktop Market

Browse all PerryLink plugins in DSH Desktop Market: **Market → Sources → Add Source → paste** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ Select**. Installation still goes through npm identity verification and your confirmation.

## Core capabilities

- **Content-addressed evidence ledger**: Stores immutable snapshots under `<ledgerRoot>/objects/<sha256>` with JSONL logs; every read recomputes hashes so tampering or missing objects surface as `contradicted`.
- **Honest origin provenance**: Bytes fetched via `ctx.web` or read from workspace files are tagged `originVerified`; inline `content` is tagged `originUnverified` across verdicts, appendices, and machine checks.
- **Five-state byte-level verification**: Matches numbers and quoted substrings literally against bound snapshots to emit `verified`, `unverified`, `insufficient`, `disproven`, or `contradicted`, preserving explicit inline markers in `report.md`.
- **Pre-seal re-audit and negative knowledge**: Re-verifies every bound claim before sealing and aborts on drift or tampering; disproved claims enter `disconfirmation.jsonl` and `disproofs.jsonl`, forcing re-reported identical claims back to `disproven` until evidence changes.
- **Self-contained sealed bundles and optional signing**: Writes `report.md`, `manifest.json`, audit logs, and default `evidence/<sha256>`, with optional detached Ed25519 `signature.json`, structured claim annotations, `sourceFile` blob CAS, session-anchored evidence (`ctx.sessionQuery`), zero-network DOI syntax checks, and non-authoritative `advisory-review.json`.

### Tools and CLI

| Surface | Type | Description |
|---|---|---|
| `evidence_add` | Tool | Register URL, workspace file, inline text, `sessionRef`, or `sourceFile` evidence |
| `research_report` | Tool | Validate, verify, and seal versioned reports (`gather: true`, `background: true`) |
| `research_trail` | Tool | Read-only claim → evidence → verdict reviewer trail and dangling-ref report |
| `ledger_query` | Tool | Read-only ledger query with live hash recomputation |
| `/research-report` | Command | `list\|latest\|verify\|trail` (requires `ctx.commands`) |
| `ctx.researchReport` | Service | Frozen `assemble` contract for sibling plugins plus `apiVersion: 2` incremental API |
| `dsh-research-verify` | Standalone CLI | `--report <dir> [--seal <sha256>] [--ledger <dir>] [--public-key <pem>] [--format json\|sarif]` |

### Examples

Observed sealed report (`research_report`):

```sh
research_report({
  topic: "示例行业概览",
  sections: [{ heading: "市场规模", paragraphs: [{ text: "2025 年全球示例行业市场规模为 1,280 亿元。", claimIds: ["c1"] }] }],
  claims: [{ id: "c1", text: "市场规模为 1,280 亿元", evidenceIds: ["ev-5dc0a84d0e48"] }],
  evidenceRefs: ["ev-5dc0a84d0e48", "ev-c6cf024e0916", "ev-61f8f4533cb7"]
})
```

```text
report sealed: /tmp/rr-test-4U2mlF/reports/示例行业概览/20261019-124904
seal (sha256 of manifest.json): 5c85c97597096ced281ca191d7abaaf7434f18b397d35ac81c31aa364a3b12f9
claims: 1 verified / 0 unverified / 0 contradicted / 0 insufficient / 0 disproven (of 1); evidence bound: 3
```

Edge case (`evidenceIds: []` seals with an explicit unverified marker):

```text
kind=sealed; verdicts[0]={"claimId":"c1","status":"unverified","note":"claim binds no evidence snapshot"}; report.md marker=Growth was 42%. [未核实]
```

## Configuration

All settings are Schemastery `Config` fields that fail loud on load when invalid. Relative `ledgerRoot` and `reportRoot` paths resolve per-call against the active session workspace.

Most-used keys:

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Master toggle; `false` mounts no capabilities |
| `ledgerRoot` | `.research-ledger` | Evidence ledger directory (objects + JSONL logs) |
| `reportRoot` | `research-reports` | Root directory for sealed versioned reports |
| `workspaceRoot` | *(session workspace)* | Workspace root for path-based evidence |
| `maxEvidenceBytes` | `2097152` | Hard UTF-8 byte cap per evidence snapshot |
| `maxEvidencePerReport` | `200` | Hard cap on bound evidence items per report |
| `includeEvidence` | `bound` | Copy bound evidence bytes into `evidence/<sha256>`; `none` stores hashes only |

See [docs/configuration.md](docs/configuration.md) for all **16 configuration keys** (including `signingKeyPath` and `advisory*`) and profile patch examples.

## FAQ

### Where are the ledger and reports stored, and what if files are edited?

They live under `ledgerRoot` (default `.research-ledger`) and `reportRoot` (default `research-reports`), isolated per session workspace when relative. Deleting or modifying a snapshot fails hash verification on the next read, marks bound claims `contradicted`, and reports `integrity: missing`/`tampered` in `ledger_query`.

### What if no fetch provider is configured?

URL fetching fails loud (`WEB_UNAVAILABLE`/`WEB_PROVIDER_UNAVAILABLE`) rather than degrading silently; search-based `gather` records uncaptured sources as explicit gaps. For private-network isolation, apply network isolation or `tools/pre-execute` policies covering `evidence_add` and `research_report`.

### Does it conflict with `dsh-data-quality`?

No. `ctx.dataQuality` is optional and resolved via `ctx.get` at call time to cross-check CSV/JSON dataset citations via its frozen `verifyCitations` contract; when absent, that branch is skipped cleanly.

### What is the performance overhead?

Deterministic verification and pre-seal re-audits are local byte operations with zero network or model calls. Fetches respect `fetchTimeoutMs`, long reports can use `background: true`, and optional advisory review is off by default.

### Why are paraphrased claims marked `unverified`?

Byte-level checking intentionally verifies literal figures and quoted substrings rather than semantic similarity, prioritizing auditability over guesswork.

## Security boundaries

- **Tamper detection by construction**: Every snapshot read recomputes SHA-256 against the index; mismatches mark bound claims `contradicted`.
- **Origin provenance boundary**: Content addressing proves immutability, while `originVerified` vs. `originUnverified` explicitly distinguishes captured vs. caller-supplied bytes.
- **Workspace containment**: Local file reads resolve both sides via `path.resolve` and reject escapes.
- **Fail-loud validation**: Invalid config bounds fail on load; missing claim refs, unknown evidence IDs, or conflicts fail on assembly.
- **No hidden credentials or network**: URLs use `ctx.web`, advisory uses `ctx.llm` only when enabled, and signing private keys never enter report bundles.
- **Reversible registration**: All surfaces register via `ctx.effect()` / `register()` for clean unload.

## Permissions & data

- **Declared permissions**: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none`.
- **Authoritative store**: External plugin session events are not persisted in DSH `0.4.0-rc.1`; the ledger JSONL logs remain the sole authoritative durable source.
- **Telemetry**: None. No analytics, accounts, or data transmission to PerryLink — see [PRIVACY.md](PRIVACY.md).

## Known limitations

- **Byte-level, not semantic**: Paraphrases without verifiable literals get `unverified`; mismatched labeled numbers get `disproven`.
- **Origin provenance cannot be upgraded offline**: Re-registering identical bytes reuses the existing record without upgrading `originUnverified`.
- **Self-signed seal without external trust anchor**: `sealHash` is the SHA-256 of `manifest.json`; supply `--seal` or an out-of-band Ed25519 `--public-key` for external trust.
- **Post-seal artifacts and zero-claim reports**: `verifier-note.md`, `signature.json`, and `advisory-review.json` sit outside the manifest; 0-claim reports return `claimsChecked: 0` and do not constitute positive verification.
- **Local execution host only & default HTTP provider**: Remote exec-hosts are rejected (`REMOTE_HOST_UNSUPPORTED`); default `web-fetch-http` does not block private addresses without deployment-side controls.
- **Raw `sourceFile` blobs remain in the ledger**: Pass `--ledger` to verify raw blobs; no built-in PDF/Office/image text extractor is included.

## Interoperability

- **Single service key**: Provides only `ctx.researchReport`.
- **Zero waterfall listeners**: Registers no `ctx.on()` listeners.
- **No HTTP routes**: Optional `client.js` registers only a keyed `tool.call.toolview` card for `research_report`.
- **Optional sibling lookups and frozen contracts**: `ctx.web`, `ctx.jobs`, `ctx.dataQuality`, `ctx.commands`, `ctx.sessionQuery`, and `ctx.llm` are resolved on demand; `assemble` and `CitationCheck*` are guarded by `scripts/verify-frozen-contract.mjs`.

## Compatibility

| Dimension | Status |
|---|---|
| Harness | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (last verified `dsh-v0.4.0-rc.1`, 2026-12-24) |
| Node | `^24.22.3 \|\| >=26.13.1` (ESM) |
| Platform | Cross-platform (host tools + optional Web card + standalone `dsh-research-verify` CLI) |
| Model | Deterministic verification requires no model; optional advisory review uses the captured session route |

Release note: npm previously skipped `0.4.8`–`0.4.12`; `0.5.7` is the current release.

## Development & ecosystem

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci
pnpm test
pnpm run build
pnpm run verify:self-contained && pnpm run verify:artifacts && pnpm run verify:frozen-contract
node scripts/check-readme-sync.mjs
pnpm run check:lockfile && pnpm pack
```

- Mirrors & distribution: [Gitee mirror](https://gitee.com/perrylink/dsh-research-report) · [dshfind page](https://dshfind.com/plugins/PerryLink/dsh-research-report) · [DSH Market](https://dsh.market/) · `dsh1024` ([deepseek1024.com](https://deepseek1024.com))
- Quality & guide: [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-research-report) · [dsh-plugin-doctor](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章) · [Ecosystem Field Guide](https://perrylink.github.io/dsh-plugin-guide/)

## Family & credits

Part of the [PerryLink](https://github.com/PerryLink) DeepSeek Harness plugin family — see [docs/family.md](docs/family.md) for the full catalog. Created and maintained by [@PerryLink](https://github.com/PerryLink). Stars, issues, and pull requests are welcome.

Licensed under [Apache License 2.0](LICENSE).
