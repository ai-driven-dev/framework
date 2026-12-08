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
```

## Transversal rules

- Read each phase before acting in it, and run every call it draws, however small the change.
- Give each call to the installed skill or agent it names, else an agent's brief to the host's default subagent, and stop on a missing skill.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts, and report without recording any outcome reached before `start`.
- {{shared rule if needed}}

> Fill every slot and delete this line. Use a single sentence of at most 150 characters for the description and one instruction per rule. Keep the first three rules verbatim and omit the optional rule when unused.
