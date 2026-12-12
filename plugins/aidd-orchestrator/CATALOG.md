# aidd-orchestrator catalog

Auto-generated index of skills, agents, references and assets shipped by the `aidd-orchestrator` plugin.

> This file is automatically updated by the `scripts/summarize-markdown.js` script.

## Table of Contents

- [`.claude-plugin`](#claude-plugin)
- [`agents`](#agents)
- [`hooks`](#hooks)
  - [`hooks/lib`](#hookslib)
- [`skills`](#skills)
  - [`skills/00-async-dev`](#skills00-async-dev)
  - [`skills/01-sdlc`](#skills01-sdlc)
  - [`skills/02-backlog`](#skills02-backlog)
  - [`skills/03-fix-bug`](#skills03-fix-bug)
  - [`skills/04-small-change`](#skills04-small-change)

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
| [flow-run.cjs](hooks/flow-run.cjs) |
| [hooks.json](hooks/hooks.json) |

#### `hooks/lib`

| File |
|------|
| [hook-state.cjs](hooks/lib/hook-state.cjs) |
| [host.cjs](hooks/lib/host.cjs) |

### `skills`

#### `skills/00-async-dev`

| Group | File | Description |
|-------|------|---|
| `references` | [routing.md](skills/00-async-dev/references/routing.md) | - |
| `-` | [SKILL.md](skills/00-async-dev/SKILL.md) | `Drive the async-dev pipeline from one entry point, whether setup, run, or review. Use when the user wants to install async dev, run a ready issue, or address PR review comments, or on a webhook trigger. Not for plain status checks.` |

#### `skills/01-sdlc`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/01-sdlc/actions/01-frame.md) | - |
| `actions` | [02-deliver.md](skills/01-sdlc/actions/02-deliver.md) | - |
| `actions` | [03-check.md](skills/01-sdlc/actions/03-check.md) | - |
| `actions` | [04-publish.md](skills/01-sdlc/actions/04-publish.md) | - |
| `assets` | [source-template.md](skills/01-sdlc/assets/source-template.md) | - |
| `scripts` | [contract.json](skills/01-sdlc/scripts/contract.json) | - |
| `scripts` | [flow-contract.json](skills/01-sdlc/scripts/flow-contract.json) | - |
| `scripts` | [flow-run.cjs](skills/01-sdlc/scripts/flow-run.cjs) | - |
| `scripts` | [flow-state.cjs](skills/01-sdlc/scripts/flow-state.cjs) | - |
| `scripts` | [validate-source.cjs](skills/01-sdlc/scripts/validate-source.cjs) | - |
| `-` | [SKILL.md](skills/01-sdlc/SKILL.md) | `Orchestrates a request end to end into a draft pull request, autonomous or supervised, isolating implementation, review and outcome challenge.` |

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
| `actions` | [01-diagnose.md](skills/03-fix-bug/actions/01-diagnose.md) | - |
| `actions` | [02-plan.md](skills/03-fix-bug/actions/02-plan.md) | - |
| `actions` | [03-implement.md](skills/03-fix-bug/actions/03-implement.md) | - |
| `actions` | [04-check.md](skills/03-fix-bug/actions/04-check.md) | - |
| `actions` | [05-publish.md](skills/03-fix-bug/actions/05-publish.md) | - |
| `scripts` | [flow-contract.json](skills/03-fix-bug/scripts/flow-contract.json) | - |
| `scripts` | [flow-run.cjs](skills/03-fix-bug/scripts/flow-run.cjs) | - |
| `scripts` | [flow-state.cjs](skills/03-fix-bug/scripts/flow-state.cjs) | - |
| `-` | [SKILL.md](skills/03-fix-bug/SKILL.md) | `Delivers a verified bug fix in a draft pull request when asked to fix a bug or regression.` |

#### `skills/04-small-change`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/04-small-change/actions/01-frame.md) | - |
| `actions` | [02-deliver.md](skills/04-small-change/actions/02-deliver.md) | - |
| `actions` | [03-check.md](skills/04-small-change/actions/03-check.md) | - |
| `actions` | [04-publish.md](skills/04-small-change/actions/04-publish.md) | - |
| `assets` | [source-template.md](skills/04-small-change/assets/source-template.md) | - |
| `scripts` | [contract.json](skills/04-small-change/scripts/contract.json) | - |
| `scripts` | [flow-contract.json](skills/04-small-change/scripts/flow-contract.json) | - |
| `scripts` | [flow-run.cjs](skills/04-small-change/scripts/flow-run.cjs) | - |
| `scripts` | [flow-state.cjs](skills/04-small-change/scripts/flow-state.cjs) | - |
| `scripts` | [validate-source.cjs](skills/04-small-change/scripts/validate-source.cjs) | - |
| `-` | [SKILL.md](skills/04-small-change/SKILL.md) | `Delivers a small change the user already knows precisely into a draft pull request, asserted and reviewed independently.` |

