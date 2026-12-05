---
status: pending
---

# Instruction: Engine writes a task's ui.md

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── plugins/
│   └── aidd-ui/
│       └── hooks/
│           ├── aidd-ui.cjs ✏️
│           └── lib/
│               ├── handoff.cjs ✅
│               └── help.cjs ✏️
└── scripts/
    └── __tests__/
        └── aidd-ui/
            └── handoff.test.js ✅
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup      | project fixture with a validated screen, its components and tokens | `validate` prints VALID | system |
| Happy path | `handoff <task folder> <screen>...` | `<task folder>/ui.md` lists each screen at its version, route and record, what the code must do, components with code links, and a capture path per state | cli |
| Edge case  | a screen not `validated` | refuses, names it, writes nothing | cli |
| Edge case  | a screen whose `code` link is at its version | listed as current, no capture to save | cli |
| Edge case  | same records, run twice | byte-identical ui.md | cli |

## Tasks to do

### `1)` Write ui.md from records

> One command derives the contract; nothing in it is typed by a model.

1. Test first: happy path, refusal, current screen, stability.
2. `handoff.cjs`: per screen, id@version, route, `code` state (to create, to update from version n, current), each state's capture path `screens/<id>.<state>@<version>.png`, saved by the implementation with the project's test tools, else by the person, `uses` with their code links. Tokens stay in the record: ui.md points to it.
3. Wire `handoff` in `aidd-ui.cjs` and `help.cjs`, with effects and exit codes like `keep`.
4. One mutation per guard turns its test red.
5. `node scripts/check/run.cjs --fix`: the generator `scripts/check/generators/aidd-ui-engine.cjs` copies the engine into every skill folder.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1    | ui.md lists every validated screen asked, with its capture paths; an unvalidated one is refused and nothing is written; two runs give the same bytes |
