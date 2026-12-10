---
status: pending
---

# Instruction: Evidence by host version

## Architecture projection

```txt
.
├── docs/COMPATIBILITY.md                          ✏️ generated "Install verified on" column
├── scripts/sync-generated-docs.mjs                ✏️ version for hosts in the host-contract matrix
└── scripts/__tests__/sync-generated-docs.test.js  ✏️ version shown, or "unverified"
```

## User Journey

```mermaid
flowchart TD
  A[Reader picks a tool] --> B{Replayed weekly?}
  B -->|yes| C[Install verified on host version]
  B -->|no| D[unverified]
```

## Test Scope

```mermaid
---
title: Test scope
---
journey
  section Setup
    matrix with claude, fixture claude-2.1.333; kimi fixture outside matrix => fixture ready: 5: system
  section Happy path
    run sync-generated-docs => Claude Code row reads 2.1.333: 5: cli
  section Edge case - no fixture
    kimi or cursor => run sync-generated-docs => row reads unverified: 1: cli
```

## Tasks to do

### `1)` Generate the column

> "Install verified on" per tool: fixture version, only for a host the host-contract matrix replays.

1. Test first, the edge case included.
2. Read the matrix hosts from `cli-ci.yml` with `js-yaml` (root dependency); map host id to tool row through the profile's id (`copilot` => GitHub Copilot), never by display name. One fixture per host today: a second one is a stated limit, not code.
3. Legend: covers install and registration; not execution. `make check-hosts` is the manual check for the rest.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | Claude Code, Codex, Copilot show their fixture version; the other 6 tools show "unverified" |
| 1 | Adding a host to the matrix with its fixture changes the cell on the next sync, no hand edit |
