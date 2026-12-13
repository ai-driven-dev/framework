---
name: 03-fix-bug
description: Delivers a verified bug fix in a draft pull request when asked to fix a bug or regression.
argument-hint: request | interactive request
---

# Fix a Bug

```mermaid
flowchart TD
  entry(["Bug report or issue"])
  diagnose["actions/01-diagnose.md"]
  plan["actions/02-plan.md"]
  implement["actions/03-implement.md"]
  check["actions/04-check.md"]
  publish["actions/05-publish.md"]
  done([Draft pull request and evidence])
  decision([Decision requested from the user])
  blocked([Run blocked])
  entry --> diagnose
  diagnose -->|cause-confirmed| implement
  diagnose -->|needs-plan| plan
  diagnose -.->|blocked| blocked
  plan -->|planned| implement
  plan -.->|blocked| blocked
  implement -->|candidate-ready| check
  implement -->|diagnosis-invalidated| diagnose
  implement -->|needs-plan| plan
  implement -.->|blocked| blocked
  check -->|approved| publish
  check -->|correction-needed| implement
  check -->|diagnosis-invalidated| diagnose
  check -.->|decision-needed| decision
  check -.->|blocked| blocked
  publish -->|published| done
  publish -->|debug-report-missing| diagnose
  publish -->|assert-report-missing| implement
  publish -->|review-report-missing| check
  publish -.->|blocked| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class diagnose,plan,implement,check,publish phase
  class done success
  class decision,blocked stop
```

## Transversal rules

- Read each phase before acting in it, and run every call it draws through the skill it names, never writing its report by hand, however small the change.
- Brief every agent, else the host's default subagent, with the task folder, the reports the run holds, its phase and the modules it touches, the `Agent` coding assertions and, for a repair, the exact findings, so it reads only the code it changes and runs a skill's validator, never its scripts.
- Run a called skill through the host's skill tool, or by reading and following its installed SKILL.md where the host has none, and stop the run only when that SKILL.md is not installed.
- Keep the run's reports in one task folder, reused for the same request or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`.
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
- Pass every call the task folder with debug.md.
- Keep ticket state unchanged.
