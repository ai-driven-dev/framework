# CLI Testing

## Tiers

`cli/tests/` mirrors `cli/src/`. A source file owes a test at its mirror path, at the tier its kind names; `cli/tests/architecture/kind-table.ts` is the kind table.

| Source | Owes | Proves |
| --- | --- | --- |
| use case, model, profile, error, controller, presenter | `*.unit.test.ts` | the decision, on fakes |
| adapter | `*.integration.test.ts` or `*.contract.test.ts` | the real medium: files, bytes, modes, a process |
| port | nothing of its own; a contract suite under the context's `testing/`, where one exists, runs on the fake and the real adapter | the fake behaves like the adapter |
| the built binary | `*.e2e.test.ts` | a command's side effects |
| the whole build, per tool | `cli/tests/golden/**/*.golden.test.ts` | the bytes each tool receives |
| the architecture | `cli/tests/architecture/**/*.arch.test.ts` | imports, kinds, folder sizes, the docs that name paths |

- `tooling` runs only in CI: it needs a real tool config.
- Unit and integration tests prove output shape; only `pnpm smoke` proves a tool consumes it.
- `test:host-contract` replays the host contract suites against the latest real `claude`, `codex` and `copilot`, weekly or by hand, and opens an issue per host on a mismatch.

## Commands

Run from `cli/`. `pnpm test` runs every project but `tooling` and never builds; e2e and golden build once into `.e2e-build/`. `pnpm golden:update [name]` rewrites stored goldens and refuses CI. `pnpm smoke` runs the built binary over every leaf command.

## Gates

| Gate | Commands | CI job |
| --- | --- | --- |
| pre-commit | `pnpm lint` (Biome and `cli/biome-plugins/`), `pnpm typecheck`, `pnpm test:arch`, `node scripts/check-cli-type-honesty.mjs` from the root | `cli-lint`, `cli-typecheck`, `cli-architecture` |
| pre-push | `pnpm knip`, `pnpm knip:production`, `pnpm jscpd`, `pnpm jscpd:profiles`, every project but `tooling` and `architecture` | `cli-knip`, `cli-jscpd`, `cli-build`, `cli-coverage` |
| CI only | the jobs no hook runs | `cli-smoke`, `cli-mutation`, `windows`, `macos`, `host-contract` |

- Every job fans into the required check `cli / gate` in `.github/workflows/cli-ci.yml`.

## Fixtures and sandbox

- `cli/tests/fixtures/` is read-only: mutate a copy.
- A sandboxed run relocates `HOME` and the tools' config homes and narrows `PATH`.
- Never run `setup`, `marketplace add` or `plugin install` at the repository root: it tracks `.codex/`, `.agents/` and `.claude/`.
