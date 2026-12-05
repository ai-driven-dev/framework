---
status: pending
---

# Instruction: The plan takes the task's ui.md into account

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── plugins/
    └── aidd-dev/
        └── skills/
            └── 01-plan/
                └── references/
                    └── findings.md ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup      | task folder holding a ui.md | file present | system |
| Happy path | `/aidd-dev:01-plan` on the task | the plan builds the screens ui.md names, saves the captures it lists, and draws no wireframe of its own | cli |
| Edge case  | no ui.md | plan unchanged from today | cli |

## Tasks to do

### `1)` One findings row

> The plan knows a UI was designed for the task.

1. `findings.md`: a row "UI to build: the task folder's `ui.md`, when present; its screens and captures are requirements, and a phase building one points to it instead of drawing a wireframe". Name no skill.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1    | a plan written on a task with ui.md covers its screens and captures; without ui.md the plan is the same as before |
