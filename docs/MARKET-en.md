# Research Report (`dsh-research-report`)

> **Ship a report whose every claim anyone can re-check offline on their own machine — change a single byte and the `manifest.json` SHA-256 seal breaks.**

![dsh-research-report real tool card](assets/dsh-research-report-tool-card-2026-12-13.png)

## Why It Matters

AI-drafted research reports rarely prove where their figures and quotes came from. `dsh-research-report` binds every claim to content-addressed immutable evidence snapshots, verifies numbers and quotes byte-for-byte, and seals a self-contained versioned report directory whose `manifest.json` SHA-256 seal anyone can audit offline with `dsh-research-verify`.

## Key Capabilities

- **Content-Addressed Evidence Ledger**: Persists snapshots under `<ledgerRoot>/objects/<sha256>` with JSONL logs; every read recomputes SHA-256 and marks tampering or missing objects `contradicted`.
- **Five-State Byte-Level Verification**: Emits `verified`, `unverified`, `insufficient`, `disproven`, or `contradicted` with explicit inline markers in `report.md`.
- **Honest Origin Provenance**: Tags fetched/workspace evidence `originVerified` and inline text `originUnverified`.
- **Pre-Seal Re-Audit & Optional Signing**: Re-verifies every claim before sealing; supports detached Ed25519 `signature.json`, session anchoring (`ctx.sessionQuery`), zero-network DOI syntax checks, and optional non-authoritative `advisory-review.json`.

## Architecture & Workflow

![dsh-research-report architecture](assets/dsh-research-report-flow-v5-light.svg)

- **Surfaces**: `evidence_add`, `research_report`, `research_trail`, `ledger_query`, `/research-report`, `ctx.researchReport` service, Web result card, and standalone `dsh-research-verify` CLI.
- **Quick Install**: `dsh plugin --profile web add dsh-research-report`
- **Try First**: Register a local evidence file with `evidence_add`, seal a report with `research_report`, and verify offline via `dsh-research-verify`.

## Security & Permissions

- Deterministic verification and pre-seal re-audit run locally with zero extra model calls by default and zero telemetry.
- Declared permissions: `fs:workspace-write`, `network:ctx-web-only`, `network:ctx-llm`, `session:read`, `session:write`, `native-code:none` · License: `Apache-2.0`.
