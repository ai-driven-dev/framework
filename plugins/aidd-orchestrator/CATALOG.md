# aidd-orchestrator catalog

Auto-generated index of skills, agents, references and assets shipped by the `aidd-orchestrator` plugin.

> This file is automatically updated by the `scripts/summarize-markdown.js` script.

## Table of Contents

- [`.claude-plugin`](#claude-plugin)
- [`agents`](#agents)
- [`hooks`](#hooks)
  - [`hooks/lib`](#hookslib)
- [`skills`](#skills)
  - [`skills/01-sdlc`](#skills01-sdlc)
  - [`skills/02-backlog`](#skills02-backlog)
  - [`skills/03-fix-bug`](#skills03-fix-bug)
  - [`skills/04-small-change`](#skills04-small-change)
  - [`skills/05-answer-review`](#skills05-answer-review)
  - [`skills/06-refactor`](#skills06-refactor)

---

### `.claude-plugin`

| File |
|------|
| [plugin.json](.claude-plugin/plugin.json) |

### `agents`

| File | Description |
|------|---|
| [executor.md](agents/executor.md) | `Implements assigned work within defined scope. Use to write or revise code and documentation, verify the result, and repair failures against the requested outcome.` |
| [explorer.md](agents/explorer.md) | `Explores a codebase to answer scoped questions. Use to locate files and symbols, trace execution or dependencies, and return relevant code with an explanation before changes.` |
| [reviewer.md](agents/reviewer.md) | `Reviews the quality and coherence of finished work. Use to find concrete defects, contradictions, duplication, and unnecessary complexity against project conventions and the real need.` |
| [validator.md](agents/validator.md) | `Validates that delivered work satisfies the request and acceptance criteria. Use to independently confirm completion and explain failures or missing verification.` |

### `hooks`

| File |
|------|
| [artifacts.cjs](hooks/artifacts.cjs) |
| [artifacts.messages.json](hooks/artifacts.messages.json) |
| [hooks.json](hooks/hooks.json) |

#### `hooks/lib`

| File |
|------|
| [hook-state.cjs](hooks/lib/hook-state.cjs) |
| [host.cjs](hooks/lib/host.cjs) |

### `skills`

#### `skills/01-sdlc`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/01-sdlc/actions/01-frame.md) | - |
| `actions` | [02-deliver.md](skills/01-sdlc/actions/02-deliver.md) | - |
| `actions` | [03-assert.md](skills/01-sdlc/actions/03-assert.md) | - |
| `actions` | [04-review.md](skills/01-sdlc/actions/04-review.md) | - |
| `actions` | [05-challenge.md](skills/01-sdlc/actions/05-challenge.md) | - |
| `actions` | [06-repair.md](skills/01-sdlc/actions/06-repair.md) | - |
| `actions` | [07-publish.md](skills/01-sdlc/actions/07-publish.md) | - |
| `assets` | [brief.md](skills/01-sdlc/assets/brief.md) | - |
| `scripts` | [contract.json](skills/01-sdlc/scripts/contract.json) | - |
| `scripts` | [flow-state.cjs](skills/01-sdlc/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/01-sdlc/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/01-sdlc/SKILL.md) | `Delivers a feature end to end into a draft pull request; for a bug or a small, clear change use its own flow.` |

#### `skills/02-backlog`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-inspect.md](skills/02-backlog/actions/01-inspect.md) | - |
| `actions` | [02-triage.md](skills/02-backlog/actions/02-triage.md) | - |
| `actions` | [03-review.md](skills/02-backlog/actions/03-review.md) | - |
| `actions` | [04-route.md](skills/02-backlog/actions/04-route.md) | - |
| `actions` | [05-assess.md](skills/02-backlog/actions/05-assess.md) | - |
| `actions` | [06-decide.md](skills/02-backlog/actions/06-decide.md) | - |
| `actions` | [07-apply.md](skills/02-backlog/actions/07-apply.md) | - |
| `actions` | [08-verify.md](skills/02-backlog/actions/08-verify.md) | - |
| `references` | [change-set.md](skills/02-backlog/references/change-set.md) | - |
| `references` | [events.md](skills/02-backlog/references/events.md) | - |
| `references` | [intake.md](skills/02-backlog/references/intake.md) | - |
| `references` | [modes.md](skills/02-backlog/references/modes.md) | - |
| `references` | [review.md](skills/02-backlog/references/review.md) | - |
| `references` | [supports.md](skills/02-backlog/references/supports.md) | - |
| `-` | [SKILL.md](skills/02-backlog/SKILL.md) | `Orchestrates a product backlog end to end. Use when the user wants to ask what it holds, or to run intake, triage, refinement, review, lifecycle events, ordering, health checks, or repair. Not for one known artifact step.` |

#### `skills/03-fix-bug`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/03-fix-bug/actions/01-frame.md) | - |
| `actions` | [02-deliver.md](skills/03-fix-bug/actions/02-deliver.md) | - |
| `actions` | [03-assert.md](skills/03-fix-bug/actions/03-assert.md) | - |
| `actions` | [04-review.md](skills/03-fix-bug/actions/04-review.md) | - |
| `actions` | [05-repair.md](skills/03-fix-bug/actions/05-repair.md) | - |
| `actions` | [06-publish.md](skills/03-fix-bug/actions/06-publish.md) | - |
| `assets` | [brief.md](skills/03-fix-bug/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/03-fix-bug/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/03-fix-bug/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/03-fix-bug/SKILL.md) | `Fixes a bug end to end into a draft pull request, diagnosing it and fixing it test first; for a feature use the sdlc flow.` |

#### `skills/04-small-change`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/04-small-change/actions/01-frame.md) | - |
| `actions` | [02-deliver.md](skills/04-small-change/actions/02-deliver.md) | - |
| `actions` | [03-assert.md](skills/04-small-change/actions/03-assert.md) | - |
| `actions` | [04-review.md](skills/04-small-change/actions/04-review.md) | - |
| `actions` | [05-repair.md](skills/04-small-change/actions/05-repair.md) | - |
| `actions` | [06-publish.md](skills/04-small-change/actions/06-publish.md) | - |
| `assets` | [brief.md](skills/04-small-change/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/04-small-change/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/04-small-change/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/04-small-change/SKILL.md) | `Delivers a small, clearly stated change into a draft pull request; for a larger or unclear request use the sdlc flow.` |

#### `skills/05-answer-review`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-collect.md](skills/05-answer-review/actions/01-collect.md) | - |
| `actions` | [02-deliver.md](skills/05-answer-review/actions/02-deliver.md) | - |
| `actions` | [03-assert.md](skills/05-answer-review/actions/03-assert.md) | - |
| `actions` | [04-review.md](skills/05-answer-review/actions/04-review.md) | - |
| `actions` | [05-repair.md](skills/05-answer-review/actions/05-repair.md) | - |
| `actions` | [06-publish.md](skills/05-answer-review/actions/06-publish.md) | - |
| `assets` | [brief.md](skills/05-answer-review/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/05-answer-review/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/05-answer-review/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/05-answer-review/SKILL.md) | `Answers a pull request's review, fixing what is wrong and replying on each thread; for a new change use the sdlc flow.` |

#### `skills/06-refactor`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/06-refactor/actions/01-frame.md) | - |
| `actions` | [02-pin.md](skills/06-refactor/actions/02-pin.md) | - |
| `actions` | [03-deliver.md](skills/06-refactor/actions/03-deliver.md) | - |
| `actions` | [04-assert.md](skills/06-refactor/actions/04-assert.md) | - |
| `actions` | [05-review.md](skills/06-refactor/actions/05-review.md) | - |
| `actions` | [06-repair.md](skills/06-refactor/actions/06-repair.md) | - |
| `actions` | [07-publish.md](skills/06-refactor/actions/07-publish.md) | - |
| `assets` | [brief.md](skills/06-refactor/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/06-refactor/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/06-refactor/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/06-refactor/SKILL.md) | `Refactors code under a pinned behavior into a draft pull request, on one axis; for a feature, a bug or a small change use its own flow.` |

