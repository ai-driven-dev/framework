---
status: pending
---

# Instruction: Assert each tool's build ships every skill's scripts

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    └── tests/
        └── integration/
            └── skill-scripts-build.integration.test.ts ✅
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | build the checkout for each tool and mode in memory | every file under a skill's `scripts/` sits byte for byte beside its built `SKILL.md` | cli |
| Edge case | move the output path of one script folder | the cases for that folder go red | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` One build test over every plugin

> Every tool's build carries the scripts.

1. Match each `plugins/*/skills/*/scripts/**` file, not one plugin's.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | each tool and mode holds every skill script, unchanged |
