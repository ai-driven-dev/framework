---
status: pending
---

# Instruction: Stop judging the reply at turn end

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── plugins/
│   └── aidd-ui/
│       └── hooks/lib/hook.cjs ✏️
└── scripts/__tests__/aidd-ui/
    └── validate.test.js ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | a turn that wrote a design file ends on a reply showing a colour code, a size in pixels and the word token | Stop answers nothing | cli |
| Edge case | a turn whose own line raised an error | Stop still names it once | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` Delete the reply check

> The hook reads no reply.

1. Remove the jargon pattern and the reply argument of the Stop check.
2. State in `ui-limits.md` that only the skills' prose keeps replies plain.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | a reply naming a code, a unit and a token holds no turn; the errors of the turn's own lines still do |
