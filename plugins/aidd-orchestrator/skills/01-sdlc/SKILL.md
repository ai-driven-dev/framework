---
name: 01-sdlc
description: Orchestrates a request end to end into a draft pull request, autonomous or supervised, isolating implementation, review and outcome challenge.
argument-hint: request | interactive request
---

# Deliver a request end to end

```mermaid
flowchart TD
  entry(["Request, with interactive as its first word for a supervised run"])
  frame["actions/01-frame.md"]
  deliver["actions/02-deliver.md"]
  check["actions/03-check.md"]
  publish["actions/04-publish.md"]
  done([Draft pull request for the trusted outcome])
  decision([Decision requested from the user])
  stopped([Run stopped with what would resume it])
  entry --> frame
  frame -->|contract-ready| deliver
  frame -->|stopped| stopped
  deliver -->|candidate-committed| check
  deliver -->|contract-gap| frame
  deliver -->|stopped| stopped
  check -->|outcome-trusted| publish
  check -->|product-findings| frame
  check -->|implementation-findings| deliver
  check -->|decision-needed| decision
  check -->|stopped| stopped
  publish -->|published| done
  publish -->|candidate-changed| check
  publish -->|frame-report-missing| frame
  publish -->|deliver-report-missing| deliver
  publish -->|check-report-missing| check
  publish -->|stopped| stopped
```

## Transversal rules

- Read each phase before acting in it, and run every call it draws, however small the change.
- Give each call to the installed skill or agent it names, else an agent's brief to the host's default subagent, and stop on a missing skill.
- Record the run with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once the task folder exists, then `route <outcome>` at each phase end, following only the route it accepts, and report without recording any outcome reached before `start`.
- Decide the mode with [mode](references/mode.md) before Frame and keep it for the whole run.
- Pass the request, spec.md and the task folder to every call, so each report lands in that folder.
- At a stopped or decision outcome, say what was withheld and what would resume the run.
- End every run by listing each artifact of the task folder as its path or the reason it is missing.
