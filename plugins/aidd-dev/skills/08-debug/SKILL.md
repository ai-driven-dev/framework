---
name: 08-debug
description: Diagnoses a bug's root cause into debug.md, never fixing it, when the user wants a symptom reproduced, its cause found, or a diagnosis reopened.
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
