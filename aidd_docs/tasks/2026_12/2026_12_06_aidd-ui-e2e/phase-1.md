---
status: done
---

# Instruction: Say per state what loads a coded screen's capture, and refuse a handoff over another task's ui.md

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── plugins/
│   └── aidd-ui/
│       ├── hooks/lib/
│       │   ├── model.cjs ✏️
│       │   └── handoff.cjs ✏️
│       └── skills/
│           └── 05-screens/assets/screen-template.md ✏️
└── scripts/__tests__/aidd-ui/
    ├── handoff.test.js ✏️
    └── skill.test.js ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | handoff of a screen whose states each carry a Capture bullet | each Load cell holds its bullet | cli |
| Edge case | handoff into a folder whose `ui.md` lists another id | exit 2, `ui.md` bytes unchanged | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` A Load cell per state, a guard before the write

> `ui.md` says how each capture loads and never overwrites another task's.

1. Copy each `## Capture` bullet into the Capture table of `ui.md` as a Load cell, empty for a state with none.
2. Refuse when `<folder>/ui.md` exists and lists an id the call does not name; write nothing and exit 2.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | the Load cell holds the bullet and an unlisted state is empty; a folder holding another id exits 2 with its bytes unchanged, the same ids rewrite it |
