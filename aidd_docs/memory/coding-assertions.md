# Coding Assertions

## Gates

| Command | When | Proves |
| --- | --- | --- |
| `pnpm exec lefthook run pre-commit --all-files` | before commit | the framework content contracts, and the `cli` lint, typecheck and architecture jobs when `cli/` changed |
| `pnpm exec commitlint --edit` | before commit | the message against `commitlint.config.cjs` |
| `pnpm exec lefthook run pre-push` | before push | the full `cli` suite, when `cli/` changed |
| `cd kanban && pnpm test` | by hand | the board: no local job fires for `kanban/` alone |

## Prerequisites

- `make setup` installs dependencies and the git hooks.
- `--no-verify` skips the local gates only; every pull request still runs CI.
- On failure, one agent per failing gate, never one for all.
- `cli` gate detail: [`internal/cli/testing.md`](internal/cli/testing.md).
