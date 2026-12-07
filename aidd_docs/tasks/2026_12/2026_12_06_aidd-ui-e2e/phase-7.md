---
status: pending
---

# Instruction: Route a refinement that changes UI to the UI capability, and point onboarding at the first UI step

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── aidd_docs/product/ui-limits.md ✏️
└── plugins/
    ├── aidd-orchestrator/skills/02-backlog/references/events.md ✏️
    └── aidd-context/skills/00-onboard/
        ├── actions/03-present.md ✏️
        └── references/state/zones.md ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | run G2 on S3, and G3 on S1 with aidd-ui installed | the events row names the capability by description; onboarding names the first UI step | cli |
| Edge case | refine without apply, and aidd-ui not installed | `aidd_docs/ui/` unchanged; onboarding names nothing | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` One row each

> A refinement reaches the UI capability and onboarding names its first step.

1. Add the events row, by description, never by skill name.
2. State in `ui-limits.md` that no script decides the routing.
3. Name the step in the Health row, read from the installed skills.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | the rows are present, nothing is written before apply, the step is named with aidd-ui installed and absent without it |
