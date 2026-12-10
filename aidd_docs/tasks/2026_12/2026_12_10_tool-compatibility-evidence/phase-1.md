---
status: pending
---

# Instruction: Every ❌ a host limit

## Architecture projection

```txt
.
├── docs/COMPATIBILITY.md                          ✏️ a Limits row per host limit
├── cli/src/composition/tool-profiles/<tool>.ts    ✏️ only for an aidd gap: deliver the surface
├── cli/tests/golden/snapshots/                    ✏️ regenerated after a gap fix
├── scripts/sync-generated-docs.mjs                ✏️ fail when a ❌ cell has no Limits row
└── scripts/__tests__/sync-generated-docs.test.js  ✏️ guard for the rule above
```

## User Journey

```mermaid
flowchart TD
  A[❌ cell] --> B{Host can carry it?}
  B -->|no| C[Limits row + upstream link]
  B -->|yes| D[Fix the build, cell turns ✅]
```

## Test Scope

```mermaid
---
title: Test scope
---
journey
  section Setup
    support record with one ❌ cell and no Limits row => fixture ready: 5: system
  section Happy path
    run sync-generated-docs on the real tree => exits 0, every ❌ has a row: 5: cli
  section Edge case - aidd gap
    host carries the surface => fix the profile, sync => cell reads ✅: 1: cli
  section Edge case - missing reason
    ❌ cell without Limits row => run sync-generated-docs => exits 1 naming tool and surface: 1: cli
```

## Tasks to do

### `1)` Classify each ❌

> Commands on Codex, Antigravity CLI, Kiro, Kimi Code CLI; Hooks on Kimi flat files.

1. Read the host's docs or binary for the surface; cite the source.
2. Host cannot carry it: Limits row under the tool's heading, limit, then what it means for the user, then the link.
3. Host can: aidd gap, go to task 2.

### `2)` Fix each aidd gap

> The build delivers the surface; the cell turns ✅.

1. Test first in the tool profile's tests; watch it fail.
2. Deliver the surface in the profile; regenerate goldens and the docs.
3. One gap per executor pass; a gap too large for one pass becomes its own phase of this plan, never a cross.

### `3)` Enforce it

> A ❌ surface cell with no Limits row fails the docs sync.

1. Test first: fixture with an unexplained ❌; watch it fail.
2. Match by tool heading and surface name in the row.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | Each of the 5 cells is classified, with its source |
| 1 | Every remaining ❌ has a Limits row with a source link |
| 2 | A fixed gap shows ✅ and its golden snapshot carries the surface |
| 3 | Removing a remaining ❌'s Limits row makes the sync exit nonzero, naming tool and surface |
