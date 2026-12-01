---
status: pending
---

# Instruction: Guides, memory and the CLI skill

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
│               └── decisions/
│                   ├── framework-source-is-machine-scope.md ✏️
│                   └── setup-delivery-per-tool-and-scope.md ✅
├── cli/
│   ├── README.md ✏️
│   └── src/
│       └── contexts/
│           ├── distribution/
│           │   └── glossary.md ✏️
│           ├── host-registration/
│           │   └── glossary.md ✏️
│           ├── installation/
│           │   └── glossary.md ✏️
│           └── tools/
│               └── glossary.md ✏️
└── docs/
    ├── COMPATIBILITY.md ✏️
    └── INSTALL.md ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | phases 1 to 3 merged | behaviour exists | system |
| Happy path | read `docs/INSTALL.md` | the matrix, `--delivery`, `--catalog`, following vs pinned, switch costs, adoption | system |
| Happy path | regenerate `docs/COMPATIBILITY.md` | delivery columns equal the tool-support golden | system |
| Edge case | `pnpm exec lefthook run pre-commit --all-files` | links, referenced paths, duplication, local paths green | cli |

## Tasks to do

### `1)` Guides

> What to run per tool and scope.

1. `docs/INSTALL.md`, `cli/README.md`: matrix, flags, hosted URL and ref forms, switches and the options limit.
2. `docs/COMPATIBILITY.md`: regenerated; read the diff.

### `2)` Memory, glossaries, skill

> One decision page; the rest point at it.

1. `setup-delivery-per-tool-and-scope.md`: routes as profile data, the `delivery` field, Git provenance, following and pinned, options carried, one machine source, terminal confirmation, codex project files only, hosted remote constant, no team-shared marketplace and why.
2. `framework-source-is-machine-scope.md`, `commands.md`: one line each.
3. Glossaries: delivery, delivery route, files route, following, pinned, Git provenance, adoption.
4. The four `working-on-cli` context pages.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | INSTALL names every matrix cell and both modes; COMPATIBILITY regenerated, no hand edit |
| 2 | pre-commit gates green over the whole tree |
