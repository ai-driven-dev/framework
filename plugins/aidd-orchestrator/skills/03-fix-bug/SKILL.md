---
name: 03-fix-bug
description: Delivers a verified bug fix in a draft pull request when asked to fix a bug or regression.
---

# Fix a Bug

```mermaid
flowchart TD
  entry(["Bug report or existing issue, led by interactive for a supervised run"])
  diagnose["actions/01-diagnose.md"]
  plan["actions/02-plan.md"]
  implement["actions/03-implement.md"]
  check["actions/04-check.md"]
  publish["actions/05-publish.md"]
  done([Draft pull request and evidence])
  blocked([Blocking evidence or prerequisite])
  entry --> diagnose
  diagnose -->|cause-confirmed| implement
  diagnose -->|needs-plan| plan
  diagnose -->|blocked| blocked
  plan -->|planned| implement
  plan -->|blocked| blocked
  implement -->|candidate-ready| check
  implement -->|diagnosis-invalidated| diagnose
  implement -->|needs-plan| plan
  implement -->|blocked| blocked
  check -->|approved| publish
  check -->|correction-needed| implement
  check -->|diagnosis-invalidated| diagnose
  check -->|blocked| blocked
  publish -->|published| done
  publish -->|debug-report-missing| diagnose
  publish -->|assert-report-missing| implement
  publish -->|review-report-missing| check
  publish -->|blocked| blocked
```

## Transversal rules

- Read each phase before acting in it, and run every call it draws, however small the change.
- Give each call to the installed skill or agent it names, else an agent's brief to the host's default subagent, and stop on a missing skill.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts, and report without recording any outcome reached before `start`.
- Run auto unless the request's first word is interactive, and in auto skip every approval wait.
- Commit the task folder only after Check approves, and change remote Git state only in Publish.
- Keep ticket state unchanged.
- End every run with the draft URL when opened, and each report of the task folder as its path or the reason it is missing.
