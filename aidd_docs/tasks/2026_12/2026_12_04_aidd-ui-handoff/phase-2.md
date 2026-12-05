---
status: pending
---

# Instruction: Skill that chooses the task's screens

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── aidd_docs/
│   └── product/
│       └── ui-limits.md ✏️
├── plugins/
│   └── aidd-ui/
│       ├── .claude-plugin/
│       │   └── plugin.json ✏️
│       ├── README.md ✏️
│       └── skills/
│           └── 07-handoff/
│               ├── SKILL.md ✅
│               ├── actions/ ✅
│               ├── references/ ✅
│               └── scripts/
│                   └── aidd-ui/ ✅
└── scripts/
    └── __tests__/
        └── aidd-ui/
            └── skill.test.js ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup      | copy of Kairos with validated screens, a task folder | screens `validated` | system |
| Happy path | `/aidd-ui:07-handoff` on the task | proposes the screens, waits, then writes only `<task>/ui.md` | cli |
| Edge case  | no validated screen | stops and names the review step | cli |
| Teardown   | delete the test chats | none left | system |

## Tasks to do

### `1)` Skill

> Pick the task's screens with the person, then let the engine write.

1. `SKILL.md` and actions: prepare (task folder, validated screens), propose (the screens the task touches), conclude (`handoff`, then report the code to write and the captures to save).
2. `references/engine.md` for `handoff`, as the other skills hold theirs.
3. Add `07-handoff` to `skill.test.js` `FOLDERS` and to `plugin.json` `skills`; its engine copy comes from the generator.

### `2)` Docs

> Say where the flow ends.

1. README: tagline (l.5), flowchart (l.19) ends `06 review → 07 handoff`, "seven skills" (l.29), scope: the implementation saves the captures. `plugin.json` description: hand screens to the code. The catalog regenerates at commit.
2. `ui-limits.md`: a capture the implementation cannot take is the person's.

### `3)` Contributor checks

> The repository gates.

1. `pnpm exec lefthook run pre-commit --all-files`, the wrapped scripts suite and `validate-skill.cjs` on `07-handoff`.
2. Run the skill on Haiku and Codex `gpt-6-luna`, on a throwaway copy; delete the sessions after.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1    | the skill waits before writing and writes only the task's ui.md |
| 2    | README and limits name the handoff and who saves captures |
| 3    | gates and `validate-skill.cjs` green; both models stop at the wait and write only ui.md |
