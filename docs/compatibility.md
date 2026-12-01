# Compatibility

Declared compatibility for this plugin, quoted verbatim from `package.json`.
This file keeps no separate version matrix of its own.

## Host (`@deepseek-ai/dsh`) and Node

- `engines.dsh`: `>=0.2.0-0 <0.4.0-0`
- `engines.node`: `^22.19.0 || >=24.9.0`
- `peerDependencies` for DSH packages (grouped by identical range):
  - `>=0.1.6-0 <0.2.0 || >=0.2.0-0 <0.3.0 || >=0.2.1-0 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0` — `@deepseek-ai/dsh-jobs`, `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-system-prompt`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/dsh-web`
- Other peers (not DSH releases): `@deepseek-ai/cordis` `^4.0.5-alpha.1`, `@deepseek-ai/schemastery` `^3.18.5-alpha.1`, `dsh-data-quality` `>=0.1.0 <0.4.0`

## Client / host shape

- `dsh.client`: absent → host-only plugin; no browser client bundle.

## Upgrade policy

- Minor follows the host: this plugin minor tracks the DSH minor line it targets.
- Patch = fixes: patch releases fix bugs/docs and never change the declared host ranges.
- Widening or narrowing a host range ships as a plugin minor.

## Verification

- `pnpm install`
- `pnpm run check` — aggregate gate, declared in `package.json`.
- `pnpm test` — `vitest run`

## Known limitations

- Manifest declarations only: no DSH release was installed, upgraded or downgraded
  and run against this plugin in this pass.
- No CI matrix tests every release admitted by the declared ranges.
