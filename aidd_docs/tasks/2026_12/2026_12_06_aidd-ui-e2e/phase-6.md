---
status: pending
---

# Instruction: Run the UI capability before a ticket's plan

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── plugins/
    └── aidd-orchestrator/
        └── skills/
            └── 01-sdlc/
                └── references/
                    └── 01-frame.md ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | run G1 on S3 | the UI capability runs before the plan and `ui.md` exists | cli |
| Edge case | a project without aidd-ui, or an auto run | the capability is skipped, and an auto run says so | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` One edge for the capability

> `ui.md` exists before the plan.

1. Name the capability by description, once, in framing.
2. Draw one edge for it in the chart, never its steps.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | in the trace the capability precedes the plan and `ui.md` exists before it |
