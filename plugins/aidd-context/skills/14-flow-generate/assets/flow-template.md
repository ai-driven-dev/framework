---
name: {{name}}
description: {{description}}
argument-hint: "[--auto] {{argument}}"
---

# {{title}}

Before any other step, start the run with `scripts/flow-state.cjs <task-folder> start <auto|interactive>` from this skill's own folder, not the project's, then follow what it prints: the task folder is the request's own, reused or created under `{task-folder}`, and the mode is `auto` only when the request carries `--auto`.

```mermaid
flowchart TD
  entry(["{{accepted request}}"])
  {{phase and terminal declarations}}
  {{edges}}
  {{stage frames, each holding its phases, then the class of every node}}
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
- {{rule that holds for every phase, if any}}
