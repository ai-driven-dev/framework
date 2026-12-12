# Coding Assertions

## Gates

| Command | When | Proves |
| --- | --- | --- |
| `pnpm exec lefthook run pre-commit --all-files` | before commit | content contracts, generated files, rule copies, `scripts/` tests, YAML, a named number in hook and flow-runtime code (Biome, `scripts/check/biome-hooks.json`); with `cli/` changed, its lint, typecheck, architecture and type honesty |
| `pnpm exec commitlint --edit` | before commit | the message against `commitlint.config.cjs` |
| `pnpm exec lefthook run pre-push` | before push | with `cli/` changed: knip, duplication, the vitest suite and the hostless smoke |
| `cli-ci.yml`, `validate.yml` | in CI | every `cli` and `kanban` job behind `cli / gate`; the pre-commit over the whole tree |

## Prerequisites

- `make setup` installs dependencies and the git hooks, then, once confirmed, this checkout's plugins into the global Claude and Codex config.
- lefthook runs pre-commit, commit-msg and pre-push; a change under `kanban/` alone fires no local job.
