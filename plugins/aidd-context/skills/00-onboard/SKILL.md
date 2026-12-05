---
name: 00-onboard
description: Guide a project's journey through AIDD, from first setup to shipping a feature. Use when the user says onboard me, where do I start, or what to do next. Not for listing every installed surface.
argument-hint: project
---

# Onboard

```mermaid
flowchart LR
  scan --> assess --> present --> run --> scan
```

## Actions

Run the actions in that order, looping. Read an action's file in `actions/` before running it.

| #  | Action  | Does                 |
| -- | ------- | -------------------- |
| 01 | [01-scan.md](actions/01-scan.md) | read the project     |
| 02 | [02-assess.md](actions/02-assess.md) | decide the next step |
| 03 | [03-present.md](actions/03-present.md) | show the screen      |
| 04 | [04-run.md](actions/04-run.md) | act on the reply     |

## Transversal rules

- Guide, do not lecture or dump.
- Name real commands only, never invented ones.
- Never run a GUIDED step unattended.
- Never test a plugin version against a registry.
- Never trust a stale status.
- Wait for an explicit reply before running anything.
