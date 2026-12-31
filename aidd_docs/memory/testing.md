---
description: which test each change needs, and how to write it
---

# Testing

## Layers

| Change | Test |
| --- | --- |
| Skill, flow, agent, hook config, plugin manifest | its form: `node scripts/check/run.cjs`; its behavior: `make eval`, which spends tokens |
| Hook code | `hook-magic-numbers` in pre-commit: Biome names every number |
| `scripts/` or a bundled hook | `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'`; never bare, which can overwrite `.git/hooks` |
| `cli/` | `cd cli && pnpm test` |
| `kanban/` | `cd kanban && pnpm test` |
| Browser journey | `aidd-qa:01-acceptance-qa` |

## When

| Step | Tests |
| --- | --- |
| Commit | scripts specs close to the change |
| Task done | `pnpm test:changed`; `plugins/` or `scripts/` changed: whole scripts suite |
| Push | `cli/` changed: CLI suite |
| Pull request | whole scripts suite; `cli/`, a hook or a skill script changed: every suite, every platform |

## Conventions

- Script or bundled hook: test in `scripts/__tests__/`.
- CLI: test in `cli/tests/`, at the source's mirror path.
- One `describe` per behaviour.
- One behaviour per test.
- Arrange, act, assert, split by a blank line.
- A test turns red when its behaviour breaks.
- No test on wording, unless no validator checks the rule.

## Browser QA

- Entry: none; this repository ships the capability and has no application to start.
