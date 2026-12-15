# Compatibility

Declared compatibility for this plugin, quoted verbatim from `package.json`.
This file keeps no separate version matrix of its own.

## Host (`@deepseek-ai/dsh`) and Node

- `engines.dsh`: `>=0.2.2-0 <0.4.0-0`
- `engines.node`: `^24.22.3 || >=26.13.1`
- `peerDependencies` for DSH packages (grouped by identical range):
  - `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0 || >=0.1.6-0 <0.2.0 || >=0.1.7-0 <0.2.0 || >=0.2.0-0 <0.4.0-0 || >=0.2.1-0 <0.4.0-0 || >=0.2.2-0 <0.4.0-0 || >=0.2.3-0 <0.4.0-0 || >=0.3.0-0 <0.4.0-0` — `@deepseek-ai/dsh-commands` (optional peer), `@deepseek-ai/dsh-jobs`, `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-system-prompt`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-web`
- Other peers (not DSH releases): `@deepseek-ai/cordis` `^4.0.5-alpha.1 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery` `^3.18.5-alpha.1 || ~3.20.0-alpha.3`, `dsh-data-quality` `>=0.1.0 <0.4.0`

## Client / host shape

- `dsh.client`: present, platform `web`; exports `./client` → `client.js` and declares package dependencies on `@deepseek-ai/dsh-client-locale`, `@deepseek-ai/dsh-client-ui-slots`, and `@deepseek-ai/dsh-client-ui-tool`. The browser half registers only the keyed `research_report` tool-result card; the host remains the owner of all tools, storage, and report roots.

## Sibling service

- `ctx.researchReport.assemble` remains the byte-frozen v1 block.
- The provider reports `apiVersion: 2` for the additive session-aware surface (`addEvidence`, `verifyClaim`, `getEvidence`, `readEvidenceContent`, `getClaim`, `listEvidence`, `listClaims`, `summarize`). `ctx.commands`, `ctx.sessionQuery`, and `ctx.llm` are optional.

## Upgrade policy

- Minor follows the host: this plugin minor tracks the DSH minor line it targets.
- Patch = fixes: patch releases fix bugs/docs and never change the declared host ranges.
- Widening or narrowing a host range ships as a plugin minor.

## Verification

- `pnpm install`
- `pnpm run check` — aggregate gate, declared in `package.json`.
- `pnpm test` — `vitest run`
- In this pass the unit/composition suites and typecheck ran against the installed
  `0.3.0-rc.2` peers. The `compat.yml` workflow additionally performs profile
  install/mount smoke tests for `0.2.2-rc.5`, `0.2.3-alpha.4`, and `0.3.0-rc.2`;
  those profile smoke jobs are not run by the local unit/composition pass.

## Known limitations

- The local pass installs the declared peer versions and runs unit/composition
  tests; it does not boot a Web profile with the plugin. Profile-level smoke is
  owned by `compat.yml`.
- No CI matrix tests every release admitted by the declared ranges.
- The plugin is local-only for filesystem work: tools declare no execution
  `host`, and remote session selections fail explicitly (`REMOTE_HOST_UNSUPPORTED`).
  `ctx.commands`, `ctx.sessionQuery`, `ctx.llm`, and `ctx.dataQuality` are optional;
  absent services fail closed or write an explicit skipped advisory/status file.
- Release history: npm skipped `0.4.8`–`0.4.12` while GitHub tags/releases existed;
  those versions are not retroactively published. `0.5.0` is the local feature
  release and publishing requires explicit authorization.
