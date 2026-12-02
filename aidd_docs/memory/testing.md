# Testing

## Layers

| Change | Test |
| --- | --- |
| Skill, agent, hook config, plugin manifest | its contract, run by `node scripts/check/run.cjs`; only findings absent from `scripts/check/baseline.json` fail |
| `scripts/` or a bundled hook | `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'` |
| `cli/` | `cd cli && pnpm test`; see [`internal/cli/testing.md`](internal/cli/testing.md) |
| `kanban/` | `cd kanban && pnpm test` |
| Browser journey | `aidd-qa:01-acceptance-qa` |

## Conventions

- Write the test first and watch it fail for the reason it names; prove each guard by breaking what it names.
- A plugin holds no tests, because `hooks/` ships into user projects: a bundled script's tests go in `scripts/__tests__/`.
- Run the scripts suite through the wrapper, never bare: bare, it can overwrite this repository's `.git/hooks`.
- Baseline keys in `scripts/check/baseline.json` start with the file path: a skill rename rewrites them in the same commit.
- No local job fires for `kanban/` alone: run its tests by hand.
- Narrowest run: `pnpm test:changed`.

## Browser QA

- No application to start: this repository ships the capability and has no browser journey of its own.
