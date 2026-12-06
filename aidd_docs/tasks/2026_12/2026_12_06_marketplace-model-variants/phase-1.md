---
status: pending
---

# Instruction: Tiers name a Claude alias; a profile declares its hosted model variant

## Architecture projection

```txt
.
├── cli/
│   ├── src/
│   │   ├── composition/
│   │   │   └── tool-profiles/
│   │   │       ├── claude.ts ✏️
│   │   │       └── codex.ts ✏️
│   │   └── contexts/
│   │       └── tools/
│   │           ├── contract/
│   │           │   └── tool-profile.ts ✏️
│   │           └── domain/
│   │               ├── models/
│   │               │   └── agent-models.ts ✏️
│   │               └── sections/
│   │                   └── models-section.ts ✏️
│   └── tests/
│       ├── contexts/
│       │   └── tools/
│       │       ├── domain/
│       │       │   ├── models/
│       │       │   │   └── agent-models.unit.test.ts ✏️
│       │       │   └── sections/
│       │       │       └── models-section.unit.test.ts ✏️
│       │       └── testing/
│       │           └── profile-conformance.contract.ts ✏️
│       └── golden/
│           └── snapshots/
│               └── framework-build/ ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | `ModelsSection` with `aliases: true`, `hostedVariant: "anthropic"` | section built | system |
| Happy path | claude build with provider `anthropic` | reviewer carries `model: opus`, explorer/executor/validator `model: haiku`, effort as the table | system |
| Happy path | `agentModels().hostedVariant()` on claude, codex, copilot | `anthropic`, `openai`, undefined | system |
| Edge case | `hostedVariant` naming a provider the tool does not run | profile conformance fails naming the tool | system |
| Edge case | `hostedVariant` on a tool with no `unattendedGitCatalog` | profile conformance fails | system |
| Edge case | `aliases: true` with a tier row that has no `alias` | section constructor throws | system |

## Tasks to do

### `1)` Alias per anthropic tier

> The table carries each Claude tier's alias; no second table.

1. Red: `agent-models.unit` asserts each anthropic tier has `alias` (`light` haiku, `standard` sonnet, `smart` opus) and no other provider has one.
2. Add `alias?: string` to `ModelProfile`; fill the three anthropic rows.

### `2)` `ModelsSection` emits the alias and answers the hosted variant

> One flag per tool; the variant capability is a models answer.

1. Red: `models-section.unit`: with `aliases: true` `tierModel` yields the alias; `hostedVariant()` answers the declared provider or undefined; constructor refuses `aliases` over a row without alias and a `hostedVariant` outside `providers`.
2. Add `aliases?` and `hostedVariant?` to `ModelsParams`; `hostedVariant()` on `AgentModelAnswers` in `tool-profile.ts`.
3. Declare claude `aliases: true, hostedVariant: "anthropic"`, codex `hostedVariant: "openai"`.
4. Red then green: `profile-conformance.contract` requires a tool declaring `hostedVariant` to declare `unattendedGitCatalog`.
5. `pnpm golden:update framework-build` only if claude pinned cells exist; read the diff: only `model:` values change.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | Mutation: drop `alias` from the `smart` row, the unit test goes red |
| 2 | Mutation: return `undefined` from `hostedVariant()`, the unit test goes red; remove the conformance clause, the contract test for a tool without Git catalog goes red |
