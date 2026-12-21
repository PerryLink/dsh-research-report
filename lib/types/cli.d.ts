/**
 * Standalone sealed-report verifier CLI. One command recomputes the seal hash
 * (SHA-256 of manifest.json), the report hash, and the audit-journal hashes,
 * re-runs the byte-level + integrity claim check against the evidence ledger,
 * and prints a SARIF 2.1.0 or JSON report. Zero network, zero model, zero
 * @deepseek-ai imports — this entry bundles to a self-contained binary.
 *
 * Usage:
 *   dsh-research-verify --report <dir> [--seal <sha256>] [--ledger <dir>] [--format json|sarif]
 *
 * @module dsh-research-report/cli
 */
export {};
//# sourceMappingURL=cli.d.ts.map