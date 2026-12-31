# Coding Assertions

## Gates

An agent runs the `Agent` rows before it calls work done; it reads `Hooks` and `CI` results and never reruns them.

### Agent

| Command | When | Proves |
| --- | --- | --- |
| `pnpm test:changed` | after a task, before a PR | the CLI tests importing a changed file and the scripts specs naming it; a spec reaching it otherwise is missed, and the whole suite catches it |
| `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'` | after a task, when `plugins/` or `scripts/` changed | the whole scripts suite, which a removed skill can leave red while every other gate passes |

### Hooks

| Command | When | Proves |
| --- | --- | --- |
| `pnpm exec lefthook run pre-commit --all-files` | before commit | content contracts, generated files, rule copies, `scripts/` tests, YAML, a named number in hook code (Biome, `scripts/check/biome-hooks.json`); with `cli/` changed, its lint, typecheck, architecture and type honesty |
| `pnpm exec commitlint --edit` | before commit | the message against `commitlint.config.cjs` |
| `pnpm exec lefthook run pre-push` | before push | with `cli/` changed: knip, duplication, the vitest suite and the hostless smoke |

### CI

| Command | When | Proves |
| --- | --- | --- |
| `ci.yml` | pull request, push to `main` | the commit messages (commitlint); on `main`, the release |
| `cli-ci.yml` | pull request, push to `main` or `next` | every `cli` and `kanban` job behind `cli / gate`, and the scripts suite |
| `validate.yml` | pull request or push, to `main` or `next` | the manifests against their schemas, and the pre-commit over the whole tree |

## Prerequisites

- `make setup` installs dependencies and the git hooks, then, once confirmed, this checkout's plugins into the global Claude and Codex config.
- lefthook runs pre-commit, commit-msg and pre-push; a change under `kanban/` alone fires no local job.
- Run the scripts suite wrapped, as its Agent row does: bare, it can overwrite this repository's `.git/hooks`.
