---
status: pending
---

# Instruction: Add-a-tool guide and links

## Architecture projection

```txt
.
├── cli/ARCHITECTURE.md   ✏️ "Add a tool" section
├── CONTRIBUTING.md       ✏️ link to compatibility and the guide
└── .github/SUPPORT.md    ✏️ "Does my tool support X" row
```

## User Journey

```mermaid
flowchart TD
  A[Contributor wants a new tool] --> B[cli/ARCHITECTURE.md Add a tool] --> C[profile, golden, fixture, sync] --> D[Row appears, unverified until replayed weekly]
```

## Test Scope

```mermaid
---
title: Test scope
---
journey
  section Happy path
    follow the guide's steps against the tree => every path it names exists: 5: system
    run the pre-commit => markdown links and named paths pass: 5: cli
```

## Tasks to do

### `1)` Write the guide

> Ordered steps, each naming the real file: tool profile, golden snapshot, host fixture, docs sync.

1. Read how Kimi was added (`git log` on its profile) and copy that order.
2. Five steps at most; no restated code.

### `2)` Link it

1. CONTRIBUTING: one line to `docs/COMPATIBILITY.md` and the guide.
2. SUPPORT: one row pointing to `docs/COMPATIBILITY.md`.

### `3)` Open the follow-up

> Memory column and project/user scope, out of this plan.

1. Issue linked from #978, naming the two missing axes.
2. Tick #978's checklist from the shipped phases, then close it.

## Test acceptance criteria

| Task | Acceptance criteria |
| ---- | ------------------- |
| 1 | Every path the guide names exists; the pre-commit's named-paths check passes |
| 2 | CONTRIBUTING and SUPPORT each link to `docs/COMPATIBILITY.md`, link check green |
| 3 | #978 links an open issue for the memory column and scope split, and is closed |
