# Coding Assertions

## Gates

| Command | When | Proves |
| --- | --- | --- |
| `pnpm exec lefthook run pre-commit --all-files` | before commit | the framework content contracts and generated files, the `scripts/` tests, YAML validity; when `cli/` changed, its Biome lint, typecheck, architecture suite and type honesty |
| `pnpm exec commitlint --edit` | before commit | the message against `commitlint.config.cjs` |
| `pnpm exec lefthook run pre-push` | before push | when `cli/` changed: knip, both duplication checks, and the vitest suite without its `tooling` and `architecture` projects |
| `cli-ci.yml`, `validate.yml` | in CI | every `cli` job fanned into `cli / gate`; the whole pre-commit replayed over the whole tree |

- The `main` and `next` rulesets require `lefthook (framework-local checks)`, `Commitlint` and `cli / gate`.

## Prerequisites

- `make setup` installs dependencies and the git hooks, then, after a confirmation, registers this checkout's marketplace and installs its plugins into the global Claude and Codex config.
- `scripts/gate-witness.js` skips a pre-push gate this exact tree already passed.
- `--no-verify` skips the local gates only: every pull request runs `cli-ci.yml`, and one targeting `main` or `next` also runs `validate.yml`.
- On failure, one agent per failing gate, never one for all.
