---
status: pending
---

# Instruction: `--model` tier overrides, the interactive question, the Copilot warning

## Architecture projection

```txt
.
├── cli/
│   ├── src/
│   │   ├── composition/
│   │   │   └── contexts/
│   │   │       └── installation.ts ✏️
│   │   ├── contexts/
│   │   │   ├── installation/
│   │   │   │   ├── application/
│   │   │   │   │   ├── agents/
│   │   │   │   │   │   └── record-agent-providers.use-case.ts ✏️
│   │   │   │   │   └── marketplace/
│   │   │   │   │       └── cache-built-marketplace.use-case.ts ✏️
│   │   │   │   ├── infrastructure/
│   │   │   │   │   └── agent-model-store-adapter.ts ✏️
│   │   │   │   └── ports/
│   │   │   │       └── agent-model-store.ts ✏️
│   │   │   ├── tools/
│   │   │   │   ├── contract/
│   │   │   │   │   ├── agent-models-request.model.ts ✏️
│   │   │   │   │   └── tool-profile.ts ✏️
│   │   │   │   └── domain/
│   │   │   │       ├── profile/
│   │   │   │       │   └── define-tool.ts ✏️
│   │   │   │       └── sections/
│   │   │   │           └── models-section.ts ✏️
│   │   │   └── translate/
│   │   │       └── application/
│   │   │           └── build-native-tree.use-case.ts ✏️
│   │   ├── orchestration/
│   │   │   ├── agent-models/
│   │   │   │   └── set-agent-models.use-case.ts ✏️
│   │   │   └── setup/
│   │   │       ├── run-setup.use-case.ts ✏️
│   │   │       └── steps/
│   │   │           └── choose-agent-models.use-case.ts ✅
│   │   └── presentation/
│   │       ├── controllers/
│   │       │   └── setup/
│   │       │       ├── setup-agent-flags.controller.ts ✏️
│   │       │       └── setup.controller.ts ✏️
│   │       └── presenters/
│   │           └── tools/
│   │               └── agent-models.presenter.ts ✏️
│   └── tests/
│       ├── contexts/
│       │   ├── installation/
│       │   │   └── testing/
│       │   │       └── agent-model-store.contract.ts ✏️
│       │   └── tools/
│       │       ├── contract/
│       │       │   └── agent-models-request.model.unit.test.ts ✏️
│       │       └── domain/
│       │           └── sections/
│       │               └── models-section.unit.test.ts ✏️
│       ├── orchestration/
│       │   ├── agent-models/
│       │   │   └── set-agent-models.use-case.unit.test.ts ✏️
│       │   └── setup/
│       │       └── steps/
│       │           └── choose-agent-models.use-case.unit.test.ts ✅
│       └── presentation/
│           └── controllers/
│               └── setup/
│                   └── setup-agent-flags.controller.unit.test.ts ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | in-memory agent-model store, fake prompter | empty store | system |
| Happy path | `setup --ide claude --model smart=claude-opus-5-5` | reviewer on the id, other roles on the anthropic preset, preset effort; local build | cli |
| Happy path | interactive: custom, Enter on light and standard, an id on smart | same as above; each question shows its preset model and its agents | cli |
| Edge case | `--model fast=x` | refused naming `light, standard, smart`; store unchanged | cli |
| Edge case | `--model light=gpt-unknown --ide codex` | warning listing the table's light id; install proceeds | cli |
| Edge case | `--provider openai --ide copilot` | install proceeds; warning that some Copilot plans refuse a pinned agent model | cli |
| Edge case | `aidd sync` after an override | rebuild keeps the override; changing it marks the cache stale | system |
| Teardown | `--provider none` | overrides and provider forgotten, main session restored | cli |

## Tasks to do

### `1)` Overrides in the build

> A tier override replaces that tier's model, never its effort.

1. Red: `models-section.unit`: `withAgentModels(contract, tool, provider, overrides)`; `tierChoices(provider)` lists tier, preset model, roles, table ids.
2. Thread `overrides?` through `buildContract`, `define-tool.ts`, `FrameworkBuildContext`, `cacheBuildFor`.

### `2)` Persist and key the overrides

> Every later build applies them; a change makes the cache stale.

1. Red: `agent-model-store.contract` round-trips overrides per tool; variant key test in `cache-built-marketplace`.
2. Store and `RecordAgentProviders` save overrides; `frameworkBuildsOf().variant` returns provider plus sorted overrides.

### `3)` Flag and question

> `--model light=…,standard=…,smart=…`, or one interactive question.

1. Red: flag parser unit (subset, unknown tier, empty id); `choose-agent-models.unit` (session, preset, custom with prefill and Enter keeps; skipped when flags given or non-interactive).
2. Add the flag in `setup-agent-flags.controller.ts`; the step in `run-setup` before install; `SetAgentModels` takes overrides.
3. Presenter: unlisted-id warning, Copilot pin warning, the role-to-tier table shown once.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | Mutation: apply the override's effort instead of the preset's, the unit test goes red |
| 2 | Mutation: leave overrides out of the variant key, the stale-cache test goes red |
| 3 | Mutation: accept an unknown tier, the refusal test goes red; drop the Copilot warning, the presenter test goes red |
