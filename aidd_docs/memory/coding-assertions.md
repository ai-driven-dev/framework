# Coding Assertions

Done means every gate below is green. CLI gates: [`internal/cli/testing.md`](internal/cli/testing.md).

## Before the code

- Write the test first; watch it fail for the reason it names.
- A test green on its first run is redundant; drop it, except a characterization test written before a move.
- Prove each guard: break what it names and watch that test, alone, go red.
- After a scripted edit, read the file back before running anything.
- Write no code for an input never seen in real data; state it as a limit.
- State a host limit only after trying to refute it: host source, every documented channel, three runs, two models.
- Duplicated logic or user-facing text is a blocking review finding.
- Comment only a non-obvious why, a stated limit, or a one-line host fact with its source.
- Between two fixes, take the one that deletes.
- No dates or ticket or run IDs in code, comments, tests, CI or docs.

## Before commit

| Command | Checks |
| --- | --- |
| `pnpm exec lefthook run pre-commit --all-files` | every pre-commit job of `lefthook.yml`; the `cli` jobs ([`internal/cli/testing.md`](internal/cli/testing.md), Gates) only when `cli/` changed |

- `kanban/` alone fires no local job: run `cd kanban && pnpm test`; CI runs `kanban-checks`.

## Before push

| Command | Checks |
| --- | --- |
| `pnpm exec lefthook run pre-push` | the `cli` jobs of [`internal/cli/testing.md`](internal/cli/testing.md), Gates, when `cli/` changed |

- `git push --delete` still runs the full `cli` suite: the hook cannot tell it from a normal push.

## On failure

- One agent per failing gate, never one agent for all.
