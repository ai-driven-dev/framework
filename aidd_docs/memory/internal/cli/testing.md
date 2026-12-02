# CLI Testing

Levels, guards, review grid: [`actions/05-test.md`](../../../../.claude/skills/working-on-cli/actions/05-test.md). Context tests: [`actions/06-context.md`](../../../../.claude/skills/working-on-cli/actions/06-context.md).

## Projects

| Project | Selects | Setup |
| --- | --- | --- |
| `unit`, `contract`, `integration`, `e2e` | `cli/tests/**/*.<name>.test.ts` | e2e builds once, into `.e2e-build/` |
| `golden` | `cli/tests/golden/**/*.golden.test.ts` | same build |
| `architecture` | `cli/tests/architecture/**/*.arch.test.ts` | |
| `tooling` | CI only: needs a real tool config | none |

## Commands

Run from `cli/`. `pnpm test` never builds `dist/`; `pnpm smoke` runs the built binary over the tools; `pnpm golden:update [name]` rewrites stored goldens and refuses to run in CI; `pnpm smoke:real` reaches real host registries: [`smoke-real.md`](smoke-real.md).

## Gates

| Gate | Commands | CI job |
| --- | --- | --- |
| pre-commit | `pnpm lint` (biome and `cli/biome-plugins/`), `pnpm typecheck`, `pnpm test:arch`, `node scripts/check-cli-type-honesty.mjs` from the root | `cli-lint`, `cli-typecheck`, `cli-architecture` |
| pre-push | `pnpm knip`, `pnpm knip:production`, `pnpm jscpd`, `pnpm jscpd:profiles`, every project but `tooling` and `architecture` | `cli-knip`, `cli-jscpd`, `cli-build`, `cli-coverage` |
| CI only | the jobs no hook runs | `cli-smoke`, `cli-mutation`, `windows`, `macos`, `host-contract` |

- Every job fans into the required check `cli / gate` in `.github/workflows/cli-ci.yml`.

## Mutation

Scopes, floors and when each runs: [`mutation.md`](mutation.md).

## Fixtures and sandbox

- `cli/tests/fixtures/` is read-only: mutate a copy.
- A sandboxed run relocates `HOME` and the tools' config homes and narrows `PATH`.
- Never run `setup`, `marketplace add` or `plugin install` at the repository root: it tracks `.codex/`, `.agents/` and `.claude/`.
- Unit and integration tests prove output shape; only `pnpm smoke` proves a tool consumes it.
