---
status: pending
---

# Instruction: Guides and memory

## Architecture projection

```txt
.
├── aidd_docs/
│   └── memory/
│       └── internal/
│           └── cli/
│               └── distribution.md ✏️
├── cli/
│   └── README.md ✏️
└── docs/
    ├── INSTALL.md ✏️
    └── SUBAGENTS.md ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Happy path | read each guide | one line each names the variant branches, `--model` and the Copilot caveat | system |
| Edge case | `pnpm exec lefthook run pre-commit --all-files` | links, duplication and local-path checks green | system |

## Tasks to do

### `1)` One line per guide

> Say what ships, no rationale.

1. `docs/INSTALL.md`: the `claude-models` and `codex-models` branches pin agent models; `aidd setup --provider` installs them.
2. `cli/README.md` setup flags: `--model light=…,standard=…,smart=…`.
3. `docs/SUBAGENTS.md` models: tiers are the knobs, roles fixed; Copilot plans may refuse a pinned model.
4. `distribution.md`: a variant is a channel `<tool>-models` with its own tags.

### `2)` Contributor checks

> Every gate green before each PR leaves draft.

1. `pnpm exec lefthook run pre-commit --all-files`, then `pnpm exec lefthook run pre-push`.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | Each guide gains one line; no sentence duplicated across documents |
| 2 | Both lefthook runs exit 0 |
