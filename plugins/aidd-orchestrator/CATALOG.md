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
  - [`skills/05-pull-request-feedback`](#skills05-pull-request-feedback)
  - [`skills/06-refactor`](#skills06-refactor)
  - [`skills/07-refine`](#skills07-refine)
  - [`skills/08-design-system`](#skills08-design-system)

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
| `actions` | [02-plan.md](skills/01-sdlc/actions/02-plan.md) | - |
| `actions` | [03-deliver.md](skills/01-sdlc/actions/03-deliver.md) | - |
| `actions` | [04-assert.md](skills/01-sdlc/actions/04-assert.md) | - |
| `actions` | [05-review.md](skills/01-sdlc/actions/05-review.md) | - |
| `actions` | [06-publish.md](skills/01-sdlc/actions/06-publish.md) | - |
| `assets` | [brief.md](skills/01-sdlc/assets/brief.md) | - |
| `scripts` | [contract.json](skills/01-sdlc/scripts/contract.json) | - |
| `scripts` | [flow-state.cjs](skills/01-sdlc/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/01-sdlc/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/01-sdlc/SKILL.md) | `Delivers a feature end to end into a draft pull request; for a bug or a small, clear change use its own flow.` |

#### `skills/02-backlog`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-collect.md](skills/02-backlog/actions/01-collect.md) | - |
| `actions` | [02-triage.md](skills/02-backlog/actions/02-triage.md) | - |
| `actions` | [03-refine.md](skills/02-backlog/actions/03-refine.md) | - |
| `actions` | [04-decide.md](skills/02-backlog/actions/04-decide.md) | - |
| `actions` | [05-apply.md](skills/02-backlog/actions/05-apply.md) | - |
| `actions` | [06-verify.md](skills/02-backlog/actions/06-verify.md) | - |
| `assets` | [brief.md](skills/02-backlog/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/02-backlog/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/02-backlog/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/02-backlog/SKILL.md) | `Puts the whole backlog in order, sorting, cleaning and prioritizing its items, then writes the changes you approve; for one item use aidd-pm.` |

#### `skills/03-fix-bug`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/03-fix-bug/actions/01-frame.md) | - |
| `actions` | [02-plan.md](skills/03-fix-bug/actions/02-plan.md) | - |
| `actions` | [03-deliver.md](skills/03-fix-bug/actions/03-deliver.md) | - |
| `actions` | [04-assert.md](skills/03-fix-bug/actions/04-assert.md) | - |
| `actions` | [05-review.md](skills/03-fix-bug/actions/05-review.md) | - |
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
| `actions` | [05-publish.md](skills/04-small-change/actions/05-publish.md) | - |
| `assets` | [brief.md](skills/04-small-change/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/04-small-change/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/04-small-change/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/04-small-change/SKILL.md) | `Delivers a small, clearly stated change into a draft pull request; for a larger or unclear request use the sdlc flow.` |

#### `skills/05-pull-request-feedback`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-collect.md](skills/05-pull-request-feedback/actions/01-collect.md) | - |
| `actions` | [02-plan.md](skills/05-pull-request-feedback/actions/02-plan.md) | - |
| `actions` | [03-deliver.md](skills/05-pull-request-feedback/actions/03-deliver.md) | - |
| `actions` | [04-assert.md](skills/05-pull-request-feedback/actions/04-assert.md) | - |
| `actions` | [05-review.md](skills/05-pull-request-feedback/actions/05-review.md) | - |
| `actions` | [06-publish.md](skills/05-pull-request-feedback/actions/06-publish.md) | - |
| `assets` | [brief.md](skills/05-pull-request-feedback/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/05-pull-request-feedback/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/05-pull-request-feedback/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/05-pull-request-feedback/SKILL.md) | `Handles the feedback received on a pull request, fixing the code and answering each comment; to review someone's code use aidd-dev.` |

#### `skills/06-refactor`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/06-refactor/actions/01-frame.md) | - |
| `actions` | [02-plan.md](skills/06-refactor/actions/02-plan.md) | - |
| `actions` | [03-pin.md](skills/06-refactor/actions/03-pin.md) | - |
| `actions` | [04-deliver.md](skills/06-refactor/actions/04-deliver.md) | - |
| `actions` | [05-assert.md](skills/06-refactor/actions/05-assert.md) | - |
| `actions` | [06-review.md](skills/06-refactor/actions/06-review.md) | - |
| `actions` | [07-publish.md](skills/06-refactor/actions/07-publish.md) | - |
| `assets` | [brief.md](skills/06-refactor/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/06-refactor/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/06-refactor/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/06-refactor/SKILL.md) | `Refactors code under a pinned behavior into a draft pull request, on one axis; for a feature, a bug or a small change use its own flow.` |

#### `skills/07-refine`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/07-refine/actions/01-frame.md) | - |
| `actions` | [02-clarify.md](skills/07-refine/actions/02-clarify.md) | - |
| `actions` | [03-decide.md](skills/07-refine/actions/03-decide.md) | - |
| `actions` | [04-assess.md](skills/07-refine/actions/04-assess.md) | - |
| `actions` | [05-write.md](skills/07-refine/actions/05-write.md) | - |
| `actions` | [06-check.md](skills/07-refine/actions/06-check.md) | - |
| `actions` | [07-save.md](skills/07-refine/actions/07-save.md) | - |
| `assets` | [brief.md](skills/07-refine/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/07-refine/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/07-refine/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/07-refine/SKILL.md) | `Takes one idea, need, ticket or file from vague to ready, settling every question with the user, or drops it with its reason; not for a whole backlog.` |

#### `skills/08-design-system`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-plan.md](skills/08-design-system/actions/01-plan.md) | - |
| `actions` | [02-design.md](skills/08-design-system/actions/02-design.md) | - |
| `actions` | [03-review.md](skills/08-design-system/actions/03-review.md) | - |
| `assets` | [brief.md](skills/08-design-system/assets/brief.md) | - |
| `scripts` | [flow-state.cjs](skills/08-design-system/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/08-design-system/scripts/messages.json) | - |
| `-` | [SKILL.md](skills/08-design-system/SKILL.md) | `Designs a need from brand to published screens, the design system alone, or what a project's design lacks; for one element use aidd-ui.` |

