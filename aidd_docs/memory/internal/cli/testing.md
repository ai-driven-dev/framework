# CLI Testing

Levels, guards, review grid: [`actions/05-test.md`](../../../../.claude/skills/working-on-cli/actions/05-test.md). Context tests: [`actions/06-context.md`](../../../../.claude/skills/working-on-cli/actions/06-context.md).

## Commands

Run from `cli/`.

- `pnpm test` never builds `dist/`; `tooling` is not among its projects.
- `pnpm smoke:real` reaches real host registries: [`smoke-real.md`](smoke-real.md).

## Gates

| Gate | Commands | CI job |
| --- | --- | --- |
| pre-commit | `pnpm lint` (biome and `cli/biome-plugins/`), `pnpm typecheck`, `pnpm test:arch`, `node scripts/check-cli-type-honesty.mjs` from the root | `cli-lint`, `cli-typecheck`, `cli-architecture` |
| pre-push | `pnpm knip`, `pnpm knip:production`, `pnpm jscpd`, `pnpm jscpd:profiles`, every project but `tooling` and `architecture` | `cli-knip`, `cli-jscpd`, `cli-build`, `cli-coverage` |
| CI only | the jobs of `cli-ci.yml` | `cli-coverage`, `cli-build`, `cli-smoke`, `cli-mutation` |

- Every job fans into the required check `cli / gate` in `.github/workflows/cli-ci.yml`.

## Fixtures and sandbox

- `cli/tests/fixtures/` is read-only: mutate a copy.
- Name a temp folder `mkdtemp(join(tmpdir(), "aidd-<thing>-"))`; `scripts/sweep-stale-test-dirs.cjs` reclaims that prefix.
- Sandbox: `cli/tests/shared/testing/cli-sandbox.builder.ts` relocates `HOME`, `XDG_CONFIG_HOME`, `USERPROFILE`, `APPDATA`, `CODEX_HOME` and narrows `PATH`.
- Never run `setup`, `marketplace add` or `plugin install` at the repository root: it tracks `.codex/`, `.agents/`, `.claude/`.
- Unit and integration tests prove output shape; only `pnpm smoke` proves a tool consumes it.
