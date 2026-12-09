# Testing

## Layers

| Change | Test |
| --- | --- |
| Skill, agent, hook config, plugin manifest | its contract: `node scripts/check/run.cjs` |
| `scripts/` or a bundled hook | `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'`; never bare, which can overwrite `.git/hooks` |
| `cli/` | `cd cli && pnpm test` |
| `kanban/` | `cd kanban && pnpm test` |
| Browser journey | `aidd-qa:01-acceptance-qa` |

## Conventions

- A new test goes in `scripts/__tests__/` for a script or a bundled hook, in `cli/tests/` at its source's mirror path for the CLI.
- Narrowest run: `pnpm test:changed`.

## Browser QA

- Entry: none; this repository ships the capability and has no application to start.
