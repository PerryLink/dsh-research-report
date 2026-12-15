# Security policy

## Reporting a vulnerability

Please **do not** open a public issue for security vulnerabilities.

Report privately through GitHub's private vulnerability reporting:

**https://github.com/PerryLink/dsh-research-report/security/advisories/new**

That flow keeps the report confidential while we triage, and it is the channel we watch first.

## Before you report

- **Redact sensitive data** from any logs or session excerpts you attach: tokens, API keys, secrets, Authorization/request headers, personal paths, and account identifiers.
- Include, when possible: the plugin version, the harness (`dsh`) version, Node and OS versions, and the minimal steps to reproduce.

## What to expect

- **Acknowledgment**: within 5 business days.
- **Triage**: within 10 business days we confirm the issue and assess severity, or ask for more details.
- **Fix**: security fixes are prepared in a private fork, released as a patch version, and announced in the release notes.

## Disclosure and credit

- We follow coordinated disclosure: a public advisory (and CVE request where appropriate) is published once a fix ships.
- Reporters are credited in the advisory unless they ask to remain anonymous. There is no bug bounty program at this time.

## Scope

This plugin is a local evidence ledger and report sealer. Its guarantees are:

- **Workspace confinement** — local evidence reads resolve against the workspace root and refuse escapes; writes stay inside the configured `ledgerRoot`/`reportRoot`.
- **No direct network** — URL capture and topic gathering ride the harness `ctx.web` seam; the plugin itself performs no `fetch` and handles no credentials. The shipped DSH `web-fetch-http` provider does **not** restrict loopback, private-network, or cloud-metadata destinations, and this plugin's `evidence_add` / `research_report` tools are not covered by a policy written only for `web_fetch`. Deployments that need that restriction must use network confinement or a `tools/pre-execute` policy that covers those tool names.
- **Tamper-evidence** — snapshot integrity is recomputed on every read; a mismatch never silently passes: bound claims verify `contradicted` and queries report the integrity state.
- **Fail-loud configuration** — every tunable is validated at mount.

### Seal trust model

`sealHash` is the SHA-256 of `manifest.json` and is self-issued: this plugin has no signing key, third-party timestamp or transparency log. It is tamper-evidence, not proof of authorship or time. Anyone who can write the report directory can rewrite the manifest and recompute a matching seal; pass `--seal` from an independently trusted channel if you need an external reference.

The verifier re-checks only the claims present. A sealed report with zero claims reports `claimsChecked: 0` and can still return `ok: true` when hashes and sections match; treat that as “nothing checked”, not as assurance.

Evidence content captured from the web or the workspace is data, and it is rendered into reports as data; like any research tooling, snapshots of hostile pages deserve the deployment's prompt-injection defenses (e.g. dsh-defend).

Vulnerabilities in the harness itself should be reported to the official harness maintainers instead.
