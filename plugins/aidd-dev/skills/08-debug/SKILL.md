---
name: 08-debug
description: Find why a bug happens by reproducing it and validating hypotheses down to a confirmed root cause, written as debug.md. Use when something breaks and the cause is unknown or contested. Not for fixing the bug, building a feature or reviewing a diff.
argument-hint: bug | symptom
---

# Skill: debug

Diagnose a bug through structured hypothesis validation and stop at the confirmed cause: the fix belongs to the caller.

## Actions

| #   | Action          | When to use                                                                   |
| --- | --------------- | ----------------------------------------------------------------------------- |
| 01  | [01-reproduce.md](actions/01-reproduce.md) | The symptom is not yet reproduced: capture its smallest trigger |
| 02  | [02-debug.md](actions/02-debug.md) | Enumerate hypotheses, validate each, confirm the cause |
| 03  | [03-reflect-issue.md](actions/03-reflect-issue.md) | Stuck or prior fixes failed: reopen the search space, instrument logs first |
| 04  | [04-report.md](actions/04-report.md) | The cause is confirmed: write it as `debug.md` |

Run `01` unless the trigger is known, then `02` (`03` when stuck), then `04`. Before running an action, read its file in `actions/`, not only the table or assets.

## Transversal rules

- Change no product code: a diagnosis leaves the tree as it found it.
- Confirm the root cause before reporting; never fix it.

## Assets

- `assets/task-template.md`: the per-hypothesis tracking file the debug action fills.
- `assets/debug-template.md`: the report `04` fills.

## References

- `references/mermaid-conventions.md`: the project's Mermaid conventions for the action-path flowchart.
