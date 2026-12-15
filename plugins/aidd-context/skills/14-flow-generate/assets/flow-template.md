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

- Run every call a phase draws through the skill or agent it names, each agent briefed with [brief.md](assets/brief.md) filled, its task folder an absolute path.
- Run every agent in the foreground, and never end the turn while one runs.
- Keep the run in one task folder, reused for the same request or created under `{task-folder}`, recorded with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once, then `route <outcome>` at each phase end.
- Run interactive, pausing at each wait, unless the request's first word is `--auto`, which takes its auto route.
- Withhold any irreversible or paid action beyond this run's task branch and draft pull request, such as merging or force-pushing, say what was withheld, and end by listing the draft pull request and each report by path.
- Run the project's Agent checks in every executor before it returns.
- Repair each finding once, so a round with any new finding is `findings` and a round whose findings all came back after their repair takes its stage's repeated outcome, noted in the pull request.
- {{shared rule if needed}}
