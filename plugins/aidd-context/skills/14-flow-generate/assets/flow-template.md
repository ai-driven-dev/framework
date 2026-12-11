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
- Keep the run's reports in one task folder, reused for the same request or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts.
- Report an outcome reached before the task folder exists without recording it.
- Run `auto` unless the request's first whole word is `interactive`, never a word of the source.
- Once the route to `done` is accepted, commit the task folder, and push it when the project has a remote, so flow.json records the end it reached.
- {{shared rule if needed}}
