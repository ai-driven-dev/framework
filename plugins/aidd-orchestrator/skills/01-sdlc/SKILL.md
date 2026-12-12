---
name: 01-sdlc
description: Orchestrates a request end to end into a draft pull request, autonomous or supervised, isolating implementation, review and outcome challenge.
argument-hint: request | interactive request
---

# Deliver a request end to end

```mermaid
flowchart TD
  entry(["Request"])
  frame["actions/01-frame.md"]
  deliver["actions/02-deliver.md"]
  check["actions/03-check.md"]
  publish["actions/04-publish.md"]
  done([Draft pull request])
  decision([User decision requested])
  stopped([Run stopped])
  entry --> frame
  frame -->|contract-ready| deliver
  frame -->|small-ready| deliver
  frame -.->|stopped| stopped
  deliver -->|candidate-committed| check
  deliver -->|small-committed| check
  deliver -->|contract-gap| frame
  deliver -.->|stopped| stopped
  check -->|outcome-trusted| publish
  check -->|small-trusted| publish
  check -->|product-findings| frame
  check -->|implementation-findings| deliver
  check -.->|decision-needed| decision
  check -.->|stopped| stopped
  publish -->|published| done
  publish -->|candidate-changed| check
  publish -->|frame-report-missing| frame
  publish -->|deliver-report-missing| deliver
  publish -->|check-report-missing| check
  publish -.->|stopped| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class frame,deliver,check,publish phase
  class done success
  class decision,stopped stop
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
- In either mode, commit and push this run's own task branch and open its draft pull request as the phases draw them, without asking, and withhold any other such action, such as merging, deleting a branch or force-pushing.
- Pass every call the request, spec.md or a small source.md, and the task folder, then wait for each agent's notification instead of polling it.
- Start a fresh agent for each call of each round.
- Amend a report already in the task folder, never write a second one.
- End every run by listing each artifact of the task folder as its path or the reason it is missing, and at a stopped or decision outcome what would resume the run.
