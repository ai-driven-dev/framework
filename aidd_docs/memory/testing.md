# Testing

## Layers

| Change | Test |
| --- | --- |
| Skill, agent, hook config, plugin manifest | its contract: `node scripts/check/run.cjs`; after editing a hook source, `node scripts/check/engine/sync.cjs` first |
| Hook code | `hook-magic-numbers` in pre-commit: Biome names every number |
| `scripts/` or a bundled hook | `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'`; never bare, which can overwrite `.git/hooks` |
| `cli/` | `cd cli && pnpm test` |
| `kanban/` | `cd kanban && pnpm test` |
| Browser journey | `aidd-qa:01-acceptance-qa` |

## Conventions

- A new test goes in `scripts/__tests__/` for a script or a bundled hook, in `cli/tests/` at its source's mirror path for the CLI.
- Narrowest run: `pnpm test:changed`.
- The further a change goes, the more runs: a commit, the scripts specs naming the changed files; a finished task, the whole scripts suite; a push, the whole CLI suite; a pull request, everything, on every platform. Commands and proofs: `coding-assertions.md`.
- Layout: one `describe` per behaviour, one behaviour per test, each test in arrange, act, assert blocks split by a blank line.
- A test guards behaviour: it turns red when that behaviour breaks. A test on wording alone stays only as the sole guard of a rule no validator checks.

## Browser QA

- Entry: none; this repository ships the capability and has no application to start.
