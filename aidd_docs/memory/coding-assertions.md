# Coding Assertions

## Gates

| Command | When | Proves |
| --- | --- | --- |
| `pnpm exec lefthook run pre-commit --all-files` | before commit | the framework content contracts and generated files, the `scripts/` tests, YAML validity; `cli` lint, typecheck, architecture and type honesty when `cli/` changed |
| `pnpm exec commitlint --edit` | before commit | the message against `commitlint.config.cjs` |
| `pnpm exec lefthook run pre-push` | before push | `cli` knip, duplication and the vitest suite without its `tooling` and `architecture` projects, when `cli/` changed |
| `cli-ci.yml`, `validate.yml` | in CI | every `cli` job fanned into `cli / gate`; the whole pre-commit replayed over the whole tree |

## Prerequisites

- `make setup` installs dependencies and the git hooks.
- `scripts/gate-witness.js` skips a pre-push gate this exact tree already passed.
- `--no-verify` skips the local gates only: every pull request runs `cli-ci.yml`, and one targeting `main` or `next` also runs `validate.yml`.
- On failure, one agent per failing gate, never one for all.
- Write the test first and watch it fail for the reason it names; a guard ships with the mutation that proves it.
- No dates or ticket or run ids in code, comments, tests, CI or docs.
- Delete each chat a CLI test of an AI tool creates, once the test is done.
- State a host limit only after trying to refute it.
- Between two fixes, take the one that deletes.
- After a scripted edit, read the file back before running anything.
- Report or commit only what output just showed.
- Duplicated logic or user-facing text is a blocking review finding.
