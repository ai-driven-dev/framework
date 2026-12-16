# Testing

## Layers

| Change | Test |
| --- | --- |
| Skill, agent, hook config, plugin manifest | its contract: `node scripts/check/run.cjs`; after editing a hook source, `node scripts/check/engine/sync.cjs` first |
| Flow (`aidd-orchestrator`) | the FLOW contract and `scripts/__tests__/flow-paths.e2e.test.js`, which drives each flow's own runtime along its drawn routes |
| Hook code | `hook-magic-numbers` in pre-commit: Biome names every number |
| `scripts/` or a bundled hook | `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/**/*.test.js'`; never bare, which can overwrite `.git/hooks` |
| `cli/` | `cd cli && pnpm test` |
| `kanban/` | `cd kanban && pnpm test` |
| Browser journey | `aidd-qa:01-acceptance-qa` |
| Skill or flow behavior | `make eval`: the cases in `evals/`, run by `claude plugin eval` on Claude only |

## Conventions

- A new test goes in `scripts/__tests__/` for a script or a bundled hook, in `cli/tests/` at its source's mirror path for the CLI.
- Narrowest run: `pnpm test:changed`.
- A test guards behaviour: it turns red when that behaviour breaks. A test on wording alone stays only as the sole guard of a rule no validator checks.

## Evals

- A case is `evals/<case>/`: `prompt.md`, `graders/*.md`, `case.yaml` and the scaffold it names; every plugin it loads sits under `plugins/`.
- Grade the outcome and the steps the flow promises with `tool_used`, `tool_order`, `file_exists` and `regex`; an `llm` grader only for short text.
- Freeze the version, run each case 3 times, and fix only a failure that repeats; a real failure becomes a case.
- Runs spend tokens and stay local: `make eval` passes `--no-publish`.

## Browser QA

- Entry: none; this repository ships the capability and has no application to start.
