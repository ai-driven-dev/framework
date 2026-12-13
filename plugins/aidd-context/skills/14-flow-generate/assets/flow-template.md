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

- Read each phase before acting in it, and run every call it draws through the skill it names, never writing its report by hand, however small the change.
- Brief every agent, else the host's default subagent, with the task folder, the reports the run holds, its phase and the modules it touches, the `Agent` coding assertions and, for a repair, the exact findings, so it reads only the code it changes and runs a skill's validator, never its scripts.
- Run a called skill through the host's skill tool, or by reading and following its installed SKILL.md where the host has none, and stop the run only when that SKILL.md is not installed.
- Keep the run's reports in one task folder, reused for the same request or created under `{task-folder}`.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts.
- Report an outcome reached before the task folder exists without recording it.
- Run `auto` unless the request's first whole word is `interactive`, never a word of the source.
- In every mode and phase, and in the brief of every agent that acts, commit and push this run's own task branch through /aidd-vcs:01-commit and open its draft pull request as the phases draw them, without asking.
- Withhold any action that spends money, is irreversible or needs user authority beyond this run's own task branch and draft pull request, such as merging, deleting a branch or force-pushing, even when the request asks for it: ask for it, carry on with the rest, say what was withheld and what would release it, and treat such an action already applied as a critical finding.
- Start a fresh agent for each call of each round in the foreground, and wait for its result before routing, never ending the turn while it runs.
- Amend a report already in the task folder, never write a second one.
- Take a phase's stop outcome when flow.json shows it already routed back for a missing report.
- End every run by listing the draft pull request's URL if opened, each task folder artifact by path or why it is missing, and at a stopped or decision outcome what would resume the run.
- Once the route to `done` is accepted, commit and push the task folder with /aidd-vcs:01-commit, so flow.json records the end it reached.
- {{shared rule if needed}}
