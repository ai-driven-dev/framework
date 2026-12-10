---
name: {{name}}
description: {{description}}
---

# {{title}}

```mermaid
flowchart TD
  entry(["{{accepted request}}"])
  {{phase and terminal declarations}}
  {{edges}}
  {{classes}}
```

## Transversal rules

- Read each phase before acting in it, and run every call it draws, however small the change.
- Give a missing agent's brief to the host's default subagent.
- Stop the run when a called skill is missing.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts.
- Report an outcome reached before the task folder exists without recording it.
- {{shared rule if needed}}

> Fill every slot and delete this line. Use a single sentence of at most 150 characters for the description and one instruction per rule. Keep the first five rules verbatim and omit the optional rule when unused.
