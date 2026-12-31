---
status: pending
---

# Instruction: Journeys start from the task's need

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── plugins/
    └── aidd-ui/
        └── skills/
            └── 01-journeys/
                └── actions/
                    └── 01-prepare.md ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup      | copy of Kairos, a task folder holding one story | file present | system |
| Happy path | `/aidd-ui:01-journeys` on the task | the journeys proposed are the story's | cli |
| Edge case  | task folder without a need | journeys from the request, as today | cli |
| Teardown   | delete the test chats | none left | system |

## Tasks to do

### `1)` One case in the journeys step

> The need written for the task reaches the journeys.

1. `01-prepare.md`, journeys step: a case "The task folder holds the need, as a spec or stories: take it as the request." Name no skill.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1    | on Haiku, journeys come from the story; without one, unchanged |
