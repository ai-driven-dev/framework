---
name: 03-fix-bug
description: Delivers a verified bug fix in a draft pull request when asked to fix a bug or regression.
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

- Read each phase before acting in it, and run every call it draws, however small the change.
- Give a missing agent's brief to the host's default subagent.
- Brief every agent that writes a report to read its template before writing it and run its validator before returning.
- Stop the run when a called skill is missing.
- Keep the run's reports in one task folder, reused for the same request or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts.
- Report an outcome reached before the task folder exists without recording it.
- Run `auto` unless the request's first whole word is `interactive`, never a word of the source.
- In every mode and phase, stop before an action that spends money, is irreversible or needs user authority, ask for it, carry on with the rest, and say what was withheld and what would release it.
- Once the route to `done` is accepted, commit the task folder, and push it when the project has a remote, so flow.json records the end it reached.
- Start a fresh agent for each call of each round.
- Pass every call the task folder with debug.md.
- Commit the task folder only after Check approves.
- Change remote Git state only in Publish.
- Keep ticket state unchanged.
- End every run with the draft URL when opened, and each report of the task folder as its path or the reason it is missing.
