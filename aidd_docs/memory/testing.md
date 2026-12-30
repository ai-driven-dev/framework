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
| Skill or flow behavior | `make eval` on Claude Code, `make eval-interactive` for a held run, `make eval-host` on OpenCode or Codex |

## Conventions

- A new test goes in `scripts/__tests__/` for a script or a bundled hook, in `cli/tests/` at its source's mirror path for the CLI.
- Narrowest run: `pnpm test:changed`.
- Layout: one `describe` per behaviour, one behaviour per test, each test in arrange, act, assert blocks split by a blank line.
- A test guards behaviour: it turns red when that behaviour breaks. A test on wording alone stays only as the sole guard of a rule no validator checks.

## Evals

- A case is `evals/<flow>/<case>/`, named `<flow>/<case>`: `prompt.md`, which lists the plugins it loads, `graders/*.md`, `case.yaml` and its scaffold; `claude plugin eval` runs it 3 times.
- Grade the outcome and the steps the flow promises with `tool_used`, `tool_order`, `file_exists` and `regex`; an `llm` grader only for short text.
- Compare runs on one model and one commit; rerun a red case once, and fix only a failure that repeats; a real failure becomes a case.
- Runs spend tokens under `EVAL_BUDGET_USD` and stay local: `make eval` passes `--no-publish`.

## Browser QA

- Entry: none; this repository ships the capability and has no application to start.
