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
- Check that a named capability is installed before calling it.
- Give an agent call to the installed agent of that role, else the same brief to the host's default subagent.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts.
- {{shared rule if needed}}

> Fill every slot and delete this line. Use a single sentence of at most 150 characters for the description and one instruction per rule. Keep the first four rules verbatim and omit the optional rule when unused.
