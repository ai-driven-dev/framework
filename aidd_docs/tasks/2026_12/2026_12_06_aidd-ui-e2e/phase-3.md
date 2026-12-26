---
status: pending
---

# Instruction: Prose fixes, one commit each

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── plugins/
│   └── aidd-ui/
│       └── skills/
│           ├── 01-journeys/actions/01-prepare.md ✏️
│           ├── 02-brand/ ✏️
│           ├── 03-foundations/actions/01-prepare.md ✏️
│           ├── 04-components/actions/01-prepare.md ✏️
│           └── 05-screens/ ✏️
└── scripts/__tests__/aidd-ui/
    └── code.test.js ✏️
```

## Test Scope

| Scenario   | Action | Observable outcome | Actor |
| ---------- | ------ | ------------------ | ----- |
| Setup | a copy of the seed the case names | ready | system |
| Happy path | run the case on the parent commit, then on the PR | red, then green, on Haiku and Codex; green on both when it held | cli |
| Edge case | a project outside git | every file under a code root read, its dependencies too | cli |
| Teardown | delete the copy and the chats it made | none left | system |

## Tasks to do

### `1)` Brand from a document, deprecate a screen, tone reach, a change in its own task folder

> Each case turns green.

1. Fix one case per commit: A3, B7, B6, and the task folder of a change to a validated element.
2. Run each case on a copy before and after.
3. F2 and nothing written before agreement held on the parent, on Haiku and Codex: no commit.

### `2)` The outside-git listing

> The code is read without git.

1. Test the listing in `code.test.js`.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | each case fixed is red on the parent and green on the PR, on Haiku and Codex; F2 and agreement are green on both |
| 2 | a dependency folder under a code root is listed outside a repository |
