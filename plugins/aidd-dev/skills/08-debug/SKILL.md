---
name: 08-debug
description: Investigates a bug when the user wants to reproduce a symptom, establish its cause, or reopen a stalled diagnosis.
argument-hint: symptom | issue | task folder
---

# Debug

```mermaid
flowchart TD
  entry([symptom or resolved issue]) --> reproduce["actions/01-reproduce.md"]
  entry -->|"usable evidence and leads remain"| debug["actions/02-debug.md"]
  entry -->|"prior investigation exhausted"| reflect["actions/03-reflect-issue.md"]
  reproduce -->|"usable evidence"| debug
  reproduce -->|"no usable evidence"| report["actions/04-report.md"]
  debug -->|"cause confirmed"| report
  debug -->|"initial leads exhausted"| reflect
  debug -->|"missing prerequisite"| report
  reflect -->|"new evidence"| debug
  reflect -->|"no actionable lead"| report
  report -->|"cause confirmed"| diagnosed([cause and evidence])
  report -->|"cause unconfirmed"| blocked([diagnosis blocked])
```

## Transversal rules

- Accept a symptom or the contents of an existing issue as input.
- Leave product behavior, tracker items and version control unchanged.
