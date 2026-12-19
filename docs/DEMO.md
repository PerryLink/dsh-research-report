# 3–5 minute demo: a sealed, re-checkable research report

**Scope.** Verified against DeepSeek Harness `0.3.0-rc.4` on 2026-12-19 (Linux, Node
v24.22.3). `dsh-research-report` is a community plugin, **not affiliated with
DeepSeek**, under Apache-2.0. It has no telemetry and this demo makes **no model
calls and no network calls** after the one-time npm download. The three input
documents are the repository's **fictional** fixtures.

**Time budget**

| Minutes | What you do | What you get |
| --- | --- | --- |
| 0:00–1:00 | Install the plugin into a throwaway `DSH_HOME` | npm package installed, bundle row visible in the profile tree |
| 1:00–2:30 | Ask a research question; run the deterministic tool runner | evidence ids + a sealed report directory + a seal hash |
| 2:30–3:30 | Verify the seal with the standalone CLI | `ok: true`, 3/3 claims re-checked, 6/6 files matched |
| 3:30–4:30 | Tamper with one byte of the report and verify again | non-zero exit, the changed file is named |
| 4:30–5:00 | Read the limits and the analyst workflow | what is proven and what is not |

## 1. Install into a throwaway `DSH_HOME` (60 seconds)

Everything below runs against a temporary home; your real `~/.dsh` is untouched.
`@0.5.3` pins the release that was current when this demo was written. On
2026-12-19 an unpinned `dsh plugin ... add dsh-research-report` in a fresh
profile resolved to `0.5.2` (published two days earlier) while `0.5.3` was
already on npm, so pin the version when you need the newest one.

```sh
DEMO_HOME="$(mktemp -d /tmp/dsh-research-demo-XXXXXX)"
export DSH_HOME="$DEMO_HOME"
dsh plugin --profile demo add dsh-research-report@0.5.3
# Restart the profile after installing; --dump-config shows the composed tree:
dsh --profile demo --dump-config | sed -n '/== dsh-research-report/,+2p'
```

Observed output:

```text
dsh: initialized profile demo at /tmp/dsh-top-research-CV3r65/profiles/demo
...
+ dsh-research-report 0.5.3
...
# == dsh-research-report
- id: dsh-research-report
  name: dsh-research-report
```

The isolated profile contained only the bundle stack; no existing sessions,
settings, or credentials were read or modified.

## 2. One research question, three sources, one seal (90 seconds)

The question used by the demo:

> Using only `fixtures/market-size.md`, `fixtures/growth.md`, and
> `fixtures/players.md`: what were the 2025 market size, growth rate, and the
> combined share of the top three vendors? Register each file as evidence, bind
> each number as a claim, and seal the report.

**In a DSH chat**, the model is expected to call `evidence_add` for each file,
then `research_report` with three claims bound to those evidence ids. The
plugin's prompt section explains that loop; the tools are real, and nothing is
auto-fabricated. This model-driven step needs a configured model and is not
part of the deterministic check below.

**The repeatable, model-free check.** From a repository checkout (this calls the
same tools through the real Cordis registries and the real tool runtime):

```sh
pnpm install
pnpm build
node docs/demo/run-demo.mjs
```

Observed output from the run on 2026-12-19:

```text
evidence_add fixtures/market-size.md: ev-5dc0a84d0e48 sha256=5dc0a84d0e48… originVerified=true
evidence_add fixtures/growth.md: ev-c6cf024e0916 sha256=c6cf024e0916… originVerified=true
evidence_add fixtures/players.md: ev-61f8f4533cb7 sha256=61f8f4533cb7… originVerified=true
research_report kind=sealed
reportDir: /tmp/rr-demo-r1Tvi1/reports/示例行业市场规模与增长率/20261219-031605
seal (sha256 of manifest.json): 1acf770f7b028b999ae2c9196b4dd62eb5f6ebea0ecd2f43d3b8161f2bd32d56
counts: {"verified":3,"unverified":0,"contradicted":0,"insufficient":0,"disproven":0}
verdicts: [{"claimId":"c-size","status":"verified"},{"claimId":"c-growth","status":"verified"},{"claimId":"c-share","status":"verified"}]
ledger: {"evidence":3,"claims":3,"tampered":0}

--- report.md: claim verification table ---
| c-size | ✅ verified | ev-5dc0a84d0e48 | 1 citation(s) located verbatim in the bound snapshot(s) |
| c-growth | ✅ verified | ev-c6cf024e0916 | 1 citation(s) located verbatim in the bound snapshot(s) |
| c-share | ✅ verified | ev-61f8f4533cb7 | 1 citation(s) located verbatim in the bound snapshot(s) |
```

`originVerified=true` matters: these snapshots were captured by this package
reading the workspace files, not asserted as inline content. Your timestamps,
report directory, and seal hash will differ (the manifest includes the run
time); the evidence ids and claim outcomes are deterministic for these files.

## 3. Verify without the plugin or the workspace (60 seconds)

The npm package ships `dsh-research-verify` (bundled as `lib/cli.js`, zero
`@deepseek-ai` imports, zero network, zero model). From the checkout you can run
the bundled entry directly; from the installed profile use
`node_modules/.bin/dsh-research-verify`.

```sh
REPORT_DIR="/tmp/rr-demo-r1Tvi1/reports/示例行业市场规模与增长率/20261219-031605"
SEAL="1acf770f7b028b999ae2c9196b4dd62eb5f6ebea0ecd2f43d3b8161f2bd32d56"
node lib/cli.js --report "$REPORT_DIR" --seal "$SEAL"
echo "exit=$?"
```

Observed: `exit=0`, and the JSON summary contained, among other fields:

```json
{
  "ok": true,
  "sealHashMatches": true,
  "reportHashMatches": true,
  "journalHashesMatch": true,
  "filesChecked": 6,
  "filesMatched": 6,
  "claimsChecked": 3,
  "claimsMatched": 3
}
```

The npm-installed copy of the verifier (`dsh-research-report@0.5.3` in the
throwaway profile) produced the same `ok: true` and `3/3` claims. The sealed
directory held `report.md`, `manifest.json`, both audit journals, the bound
evidence under `evidence/<sha256>/`, and the post-seal `verifier-note.md`.

## 4. Tamper once, verify again (60 seconds)

```sh
TAMPERED="$(mktemp -d /tmp/rr-demo-tampered-XXXXXX)"
cp -r "$REPORT_DIR" "$TAMPERED/report"
printf '\nforged line\n' >> "$TAMPERED/report/report.md"
node lib/cli.js --report "$TAMPERED/report"
echo "exit=$?"
```

Observed:

```text
exit=1
...
"sealHash": "1acf770f7b028b999ae2c9196b4dd62eb5f6ebea0ecd2f43d3b8161f2bd32d56",
"reportHashMatches": false,
"filesChecked": 6,
"filesMatched": 5,
"fileProblems": [
  "listed sealed file hash mismatch: report.md"
],
```

The seal itself is unchanged; the report no longer matches the seal because a
sealed file changed. The repository's `test/e2e.spec.ts` covers the other
direction (changing an evidence snapshot turns its claims `contradicted` and
blocks re-sealing) with `pnpm exec vitest run test/e2e.spec.ts`.

## 5. A non-programming research / investment workflow

The same tools serve a desk workflow without writing code:

1. **Collect the raw material.** Use `dsh-industry-research` to build the
   industry-chain map, track public policy/news, and scan company cards; pass
   its evidence into `dsh-research-report` through `ctx.researchReport`. Paid or
   login-walled sources are out of scope: convert them to text/CSV and pass
   those in (there is no built-in PDF/Office extractor).
2. **Ask in plain language.** "For this company, what are the 2025 market size,
   growth rate, and top-three concentration? Cite the sentence for each number."
   The model calls `evidence_add`, `research_report`, and `ledger_query`; the
   analyst does not edit JSON by hand.
3. **Ship the sealed directory for review.** A reviewer re-runs
   `dsh-research-verify --report <dir>` without your workspace, plugin ledger,
   or model. Unsupported or contradicted claims stay visibly marked
   (`[未核实]`, `[已证伪]`, `[与证据矛盾]`), appear in the appendix, and are
   counted in the result. Nothing is silently passed.

**Not investment advice.** The demo fixtures are fictional and the plugin only
supports research; it does not trade, predict prices, or certify source truth.

## What this demo proves — and what it does not

Proven by the observed run: isolated install of 0.5.3; profile-config presence;
three workspace-captured evidence snapshots; a sealed report with 3/3 verified
claims; independent verification of seal, file list, journals, and claims;
one-byte tamper detection with a non-zero exit.

Not exercised here: a live model/GUI session, the browser result card, web
fetching, the optional Ed25519 signature, and the optional advisory review.
These are documented in [README.md](../README.md) and
[README-en.md](../README-en.md); they require a model/web route or extra
configuration. The seal is self-issued unless an independent public key or
expected seal hash is supplied, and verification is byte-level rather than
semantic — see the known limitations in the README.

No screenshot is included; the outputs above are copied from a real terminal
run. The author does not claim an official DeepSeek certification, security
audit, or marketplace endorsement.
