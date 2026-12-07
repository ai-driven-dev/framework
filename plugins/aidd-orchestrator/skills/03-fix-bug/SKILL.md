---
name: 03-fix-bug
description: Delivers a verified bug fix in a draft pull request when asked to fix a bug or regression.
---

# Fix a Bug

```mermaid
flowchart TD
  entry(["Bug report or existing issue, led by interactive for a supervised run"])
  diagnose("references/01-diagnose.md")
  plan("references/02-plan.md")
  implement("references/03-implement.md")
  check("references/04-check.md")
  publish("references/05-publish.md")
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
- Check that a named capability is installed before calling it.
- Give an agent call to the installed agent of that role, else the same brief to the host's default subagent.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts.
- Run auto unless the request's first word is interactive, and in auto skip every approval wait.
- Commit only the task folder after Check approves, and change remote Git state only in Publish.
- Keep ticket state unchanged.
- End every run with the draft URL when opened, and each report of the task folder as its path or the reason it is missing.
