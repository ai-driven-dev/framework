---
status: pending
---

# Instruction: Audit a project's UI into a report that fixes nothing

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── plugins/
│   └── aidd-ui/
│       ├── skills/
│       │   └── 08-audit/ ✅
│       └── .claude-plugin/plugin.json ✏️
├── docs/CATALOG.md ✏️
└── scripts/__tests__/check/
    └── ui-audit-contract.test.js ✅
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | run the audit on a copy holding known gaps | report.md lists each with file and line | cli |
| Edge case | a project with no gap | an empty report and no code diff | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` The audit skill and its report contract

> A report names every gap and changes nothing.

1. Write `aidd_docs/tasks/<month>/<day>_ui-audit/report.md`, kind `ui-audit`, no `scope`, never named `ui.md`.
2. Edit the catalog by hand.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | the report contract holds, the gaps are listed with file and line, zero code diff |
