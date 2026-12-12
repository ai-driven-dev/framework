# aidd-dev catalog

Auto-generated index of skills, agents, references and assets shipped by the `aidd-dev` plugin.

> This file is automatically updated by the `scripts/summarize-markdown.js` script.

## Table of Contents

- [`.claude-plugin`](#claude-plugin)
- [`hooks`](#hooks)
  - [`hooks/lib`](#hookslib)
- [`skills`](#skills)
  - [`skills/01-plan`](#skills01-plan)
  - [`skills/02-implement`](#skills02-implement)
  - [`skills/03-assert`](#skills03-assert)
  - [`skills/04-audit`](#skills04-audit)
  - [`skills/05-review`](#skills05-review)
  - [`skills/06-test`](#skills06-test)
  - [`skills/07-refactor`](#skills07-refactor)
  - [`skills/08-debug`](#skills08-debug)
  - [`skills/09-for-sure`](#skills09-for-sure)
  - [`skills/10-batch`](#skills10-batch)

---

### `.claude-plugin`

| File |
|------|
| [plugin.json](.claude-plugin/plugin.json) |

### `hooks`

| File |
|------|
| [artifacts.cjs](hooks/artifacts.cjs) |
| [artifacts.messages.json](hooks/artifacts.messages.json) |
| [flow-run.cjs](hooks/flow-run.cjs) |
| [hooks.json](hooks/hooks.json) |

#### `hooks/lib`

| File |
|------|
| [hook-state.cjs](hooks/lib/hook-state.cjs) |
| [host.cjs](hooks/lib/host.cjs) |

### `skills`

#### `skills/01-plan`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-capture.md](skills/01-plan/actions/01-capture.md) | - |
| `actions` | [02-explore.md](skills/01-plan/actions/02-explore.md) | - |
| `actions` | [03-conclude.md](skills/01-plan/actions/03-conclude.md) | - |
| `assets` | [phase-template.md](skills/01-plan/assets/phase-template.md) | - |
| `assets` | [plan-template.md](skills/01-plan/assets/plan-template.md) | - |
| `references` | [findings.md](skills/01-plan/references/findings.md) | - |
| `references` | [plan-checks.md](skills/01-plan/references/plan-checks.md) | - |
| `references` | [wireframe-conventions.md](skills/01-plan/references/wireframe-conventions.md) | - |
| `scripts` | [contract.json](skills/01-plan/scripts/contract.json) | - |
| `scripts` | [validate-plan.cjs](skills/01-plan/scripts/validate-plan.cjs) | - |
| `-` | [SKILL.md](skills/01-plan/SKILL.md) | `Turn a request, ticket, or file into a phased implementation plan. Use to plan a feature before building, or to turn a ticket into phases. Not for writing code or reviewing a diff.` |

#### `skills/02-implement`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-prepare.md](skills/02-implement/actions/01-prepare.md) | - |
| `actions` | [02-execute.md](skills/02-implement/actions/02-execute.md) | - |
| `actions` | [03-finalize.md](skills/02-implement/actions/03-finalize.md) | - |
| `assets` | [run-template.md](skills/02-implement/assets/run-template.md) | - |
| `references` | [commits.md](skills/02-implement/references/commits.md) | - |
| `references` | [stop.md](skills/02-implement/references/stop.md) | - |
| `scripts` | [contract.json](skills/02-implement/scripts/contract.json) | - |
| `scripts` | [validate-implement.cjs](skills/02-implement/scripts/validate-implement.cjs) | - |
| `-` | [SKILL.md](skills/02-implement/SKILL.md) | `Write an existing plan's code, phase by phase, until every acceptance criterion holds. Use when a plan exists and needs implementing. Do NOT use to write a plan, review a diff.` |

#### `skills/03-assert`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-assert.md](skills/03-assert/actions/01-assert.md) | - |
| `assets` | [assert-template.md](skills/03-assert/assets/assert-template.md) | - |
| `scripts` | [contract.json](skills/03-assert/scripts/contract.json) | - |
| `scripts` | [validate-assert.cjs](skills/03-assert/scripts/validate-assert.cjs) | - |
| `-` | [SKILL.md](skills/03-assert/SKILL.md) | `Assert the work against the project's coding assertions into a pass or fail report. Use to verify an implementation. Not for fixing code, reviewing a diff, or writing tests.` |

#### `skills/04-audit`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-code-quality.md](skills/04-audit/actions/01-code-quality.md) | - |
| `actions` | [02-architecture.md](skills/04-audit/actions/02-architecture.md) | - |
| `actions` | [03-security.md](skills/04-audit/actions/03-security.md) | - |
| `actions` | [04-dependencies.md](skills/04-audit/actions/04-dependencies.md) | - |
| `actions` | [05-performance.md](skills/04-audit/actions/05-performance.md) | - |
| `actions` | [06-tests.md](skills/04-audit/actions/06-tests.md) | - |
| `actions` | [07-ui.md](skills/04-audit/actions/07-ui.md) | - |
| `assets` | [audit-template.md](skills/04-audit/assets/audit-template.md) | - |
| `scripts` | [contract.json](skills/04-audit/scripts/contract.json) | - |
| `scripts` | [validate-audit.cjs](skills/04-audit/scripts/validate-audit.cjs) | - |
| `-` | [SKILL.md](skills/04-audit/SKILL.md) | `Audit a codebase read-only across seven quality pillars into one ranked report. Use when the user wants to assess, health-check, or audit a codebase or one pillar. Not for fixing findings, reviewing a change, or checking a feature works.` |

#### `skills/05-review`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-prepare.md](skills/05-review/actions/01-prepare.md) | - |
| `actions` | [02-review.md](skills/05-review/actions/02-review.md) | - |
| `actions` | [03-conclude.md](skills/05-review/actions/03-conclude.md) | - |
| `assets` | [review-template.md](skills/05-review/assets/review-template.md) | - |
| `references` | [axis-code.md](skills/05-review/references/axis-code.md) | - |
| `references` | [axis-functional.md](skills/05-review/references/axis-functional.md) | - |
| `references` | [axis-relevancy.md](skills/05-review/references/axis-relevancy.md) | - |
| `references` | [rubric.md](skills/05-review/references/rubric.md) | - |
| `scripts` | [contract.json](skills/05-review/scripts/contract.json) | - |
| `scripts` | [validate-review.cjs](skills/05-review/scripts/validate-review.cjs) | - |
| `-` | [SKILL.md](skills/05-review/SKILL.md) | `Reviews work and says whether it is ready, naming each defect with its fix, when the user wants a change or diff reviewed.` |

#### `skills/06-test`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-test.md](skills/06-test/actions/01-test.md) | - |
| `actions` | [02-test-journey.md](skills/06-test/actions/02-test-journey.md) | - |
| `-` | [SKILL.md](skills/06-test/SKILL.md) | `Write and iterate developer-side tests until they pass, or validate a user journey end to end in the browser during implementation. Use when the user wants to add coverage, find what's untested, or walk a flow while building it. Do NOT use for independent acceptance QA or reviewer evidence, auditing test health, or debugging a failure.` |

#### `skills/07-refactor`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-performance.md](skills/07-refactor/actions/01-performance.md) | - |
| `actions` | [02-security.md](skills/07-refactor/actions/02-security.md) | - |
| `actions` | [03-cleanup.md](skills/07-refactor/actions/03-cleanup.md) | - |
| `actions` | [04-architecture.md](skills/07-refactor/actions/04-architecture.md) | - |
| `-` | [SKILL.md](skills/07-refactor/SKILL.md) | `Improve code across four axes (cleanup, performance, security, architecture) by scanning and fixing, or applying a pushed audit report. Use when the user wants to refactor, optimize, harden, or remove code. Not for read-only diagnosis or adding tests.` |

#### `skills/08-debug`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-reproduce.md](skills/08-debug/actions/01-reproduce.md) | - |
| `actions` | [02-debug.md](skills/08-debug/actions/02-debug.md) | - |
| `actions` | [03-reflect-issue.md](skills/08-debug/actions/03-reflect-issue.md) | - |
| `actions` | [04-report.md](skills/08-debug/actions/04-report.md) | - |
| `assets` | [debug-template.md](skills/08-debug/assets/debug-template.md) | - |
| `references` | [broaden.md](skills/08-debug/references/broaden.md) | - |
| `references` | [hypotheses.md](skills/08-debug/references/hypotheses.md) | - |
| `references` | [mermaid-conventions.md](skills/08-debug/references/mermaid-conventions.md) | - |
| `scripts` | [contract.json](skills/08-debug/scripts/contract.json) | - |
| `scripts` | [validate-debug.cjs](skills/08-debug/scripts/validate-debug.cjs) | - |
| `-` | [SKILL.md](skills/08-debug/SKILL.md) | `Investigates a bug when the user wants to reproduce a symptom, establish its cause, or reopen a stalled diagnosis.` |

#### `skills/09-for-sure`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-init-tracking.md](skills/09-for-sure/actions/01-init-tracking.md) | - |
| `actions` | [02-auto-accept.md](skills/09-for-sure/actions/02-auto-accept.md) | - |
| `actions` | [03-autonomous-loop.md](skills/09-for-sure/actions/03-autonomous-loop.md) | - |
| `assets` | [autonomous-loop-worker-prompt.md](skills/09-for-sure/assets/autonomous-loop-worker-prompt.md) | - |
| `assets` | [plan-template.md](skills/09-for-sure/assets/plan-template.md) | - |
| `references` | [autonomous-loop-log-format.md](skills/09-for-sure/references/autonomous-loop-log-format.md) | - |
| `-` | [SKILL.md](skills/09-for-sure/SKILL.md) | `Run an iterative agent loop that retries until a runnable success condition passes. Use when the user says "for sure", "keep trying until", or wants guaranteed completion against a success command. Not for one-shot tasks or uncheckable goals.` |

#### `skills/10-batch`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-batch.md](skills/10-batch/actions/01-batch.md) | - |
| `-` | [SKILL.md](skills/10-batch/SKILL.md) | `Split a request into independent tasks, execute them in parallel, and summarize each agent's task, status, and result. Use when the user says "batch" or asks to execute a multi-part request in parallel.` |

