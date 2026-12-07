---
status: pending
---

# Instruction: Drop the UI pillar the aidd-ui audit owns

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── plugins/
│   └── aidd-dev/
│       └── skills/
│           └── 04-audit/
│               ├── actions/07-ui.md ❌
│               └── SKILL.md ✏️
└── scripts/check/baseline.json ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | run `node scripts/check/run.cjs` | no finding for the dropped pillar | cli |
| Edge case | a project without aidd-ui | loses its UI pillar, said in the commit | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` Remove the pillar

> aidd-dev audits no UI.

1. Delete the pillar and its mentions.
2. Remove its baseline keys in the same commit.
3. Say the removal plainly in the message body, with no `!` and no BREAKING CHANGE footer: it ships as a minor release.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | the check run is green and the baseline holds no key of the deleted file |
