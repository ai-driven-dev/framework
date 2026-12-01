# Testing

CLI projects and gates: [`internal/cli/testing.md`](internal/cli/testing.md). Mutation scopes and floors: the `$comment` of `cli/mutation-scopes.json`; before a push, `node cli/scripts/run-mutation.mjs --changed`.

## Strategy

| Surface | Validated by |
| --- | --- |
| Skills, agents, hook configs, plugin manifests | the contract of each kind, run by `node scripts/check/run.cjs` (pre-commit `framework-content`, with `--fix`); a finding fails unless `scripts/check/baseline.json` holds it |
| Plans, runs, rules, commands, stories | the contract beside the skill that writes them, run by its `validate-<kind>.cjs`; archived plans are not validated in CI. A new kind: [`docs/MAINTAINERS.md`](../../docs/MAINTAINERS.md#add-to-the-framework) |

Baseline keys in `scripts/check/baseline.json` start with the file path. On a skill rename, rewrite that path prefix in its keys in the same commit, or `run.cjs` reports the old findings as fresh and the old keys as gone.

## Conventions

- A plugin holds no tests: `hooks/` ships into user projects. A bundled script's tests go in `scripts/__tests__/`.
- Run the scripts suite wrapped: bare, it can overwrite this repository's `.git/hooks`.
- Delete each chat a CLI test of an AI tool creates, once the test is done.

## Run

| Command | Scope |
| --- | --- |
| `pnpm test:changed` | only the specs a change can break; run it while working |
| `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'` | repository scripts and hooks |

## Browser QA

- Runner: `npx --yes @playwright/cli@0.1.17`, pinned; never `latest`.
- This repository ships the capability; it has no browser journey of its own.
