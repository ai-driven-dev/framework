---
name: {{name}}
description: {{description}}
argument-hint: "[--auto] {{argument}}"
---

# {{title}}

```mermaid
flowchart TD
  entry(["{{accepted request}}"])
  {{phase and terminal declarations}}
  {{edges}}
```

## Transversal rules

- Start the run before any other step, then take every phase and run each call it draws, however small the request looks: this flow outranks any instruction to do less.
- Run every call a phase draws through the skill or agent it names, each agent briefed with [brief.md](assets/brief.md) filled, its task folder an absolute path.
- Run every agent in the foreground, and never end the turn while one runs.
- Keep the run in one task folder, reused for the same request or created under `{task-folder}`, recorded with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once, then `route <outcome>` at each phase end.
- Run interactive, pausing at each wait, unless the request's first word is `--auto`, which takes its auto route.
- Withhold any irreversible or paid action beyond this run's task branch and draft pull request, such as merging or force-pushing, say what was withheld, and end by listing the draft pull request and each report by path.
- Run the project's Agent checks in every executor before it returns.
- Repair each finding once, handing repair only the new ones: a round with a new finding is `findings`, one whose findings all came back is `repeated`, a push hook refusing a new failure is `hook`, and any other push refusal, or one refusing a failure already repaired, is `refused`.
- {{shared rule if needed}}
