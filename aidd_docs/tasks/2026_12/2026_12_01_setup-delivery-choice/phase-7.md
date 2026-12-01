---
status: pending
---

# Instruction: Guides, memory and the CLI skill say what setup offers

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── .claude/
│   └── skills/
│       └── working-on-cli/
│           └── references/
│               └── contexts/
│                   ├── distribution.md ✏️
│                   ├── host-registration.md ✏️
│                   ├── installation.md ✏️
│                   └── tools.md ✏️
├── aidd_docs/
│   └── memory/
│       └── internal/
│           └── cli/
│               ├── commands.md ✏️
│               ├── distribution.md ✏️
│               ├── host-registration.md ✏️
│               └── decisions/
│                   ├── framework-source-is-machine-scope.md ✏️
│                   └── setup-delivery-per-tool-and-scope.md ✅
├── cli/
│   └── README.md ✏️
└── docs/
    ├── COMPATIBILITY.md ✏️
    └── INSTALL.md ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Phases 1 to 6 merged on `next` | the behaviour to document exists | system |
| Happy path | Read `docs/INSTALL.md` | per tool and scope: the deliveries offered, the flags, the hosted URL and tag form, how to switch and what it costs | system |
| Happy path | Regenerate `docs/COMPATIBILITY.md` | its delivery columns match the tool-support golden | system |
| Edge case | `pnpm exec lefthook run pre-commit --all-files` | referenced paths, links, doc duplication and local-path checks green | cli |

## Tasks to do

### `1)` The person's guides

> What to run, per tool and per scope, and what a switch costs.

1. `docs/INSTALL.md`: the matrix, `--delivery` and `--catalog`, "shared with the team", the hosted URL and `<tool>-vX.Y.Z`, switching and claude's erased options, adopting a hand-made registration.
2. `docs/COMPATIBILITY.md`: regenerated through its generator; read the diff.
3. `cli/README.md`: the setup flags and where each delivery lands on the machine.

### `2)` Memory and the skill

> One decision page; every other page points at it.

1. `decisions/setup-delivery-per-tool-and-scope.md`: routes as profile data, the recorded `delivery` field (the manifest format decision this adds), the Git provenance kind, the verified-tag rule and the floor, the confirmation on a terminal, codex project as files only, the hosted remote constant.
2. `framework-source-is-machine-scope.md`: the shared user registration may be hosted; claims unchanged.
3. `commands.md`, `distribution.md`, `host-registration.md`: one line each pointing at the decision.
4. The four `working-on-cli` context pages: where a delivery route, a catalog location and a Git provenance live.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | INSTALL names every matrix cell and both flags; COMPATIBILITY regenerated with no hand edit |
| 2 | the pre-commit gates pass over the whole tree; no sentence written in two documents |
