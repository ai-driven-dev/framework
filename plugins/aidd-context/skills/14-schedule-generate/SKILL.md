---
name: 14-schedule-generate
description: Configures a scheduled agent task and proves it on one real run, when the user wants to schedule agent work or test an existing scheduled task.
argument-hint: request | existing task
---

# Schedule Generate

```mermaid
flowchart LR
  entry([request]) -->|"new task"| configure["read actions/01-configure.md"]
  entry -->|"existing task"| test["read actions/02-test.md"]
  configure -->|"draft only"| draft((draft))
  configure -->|"otherwise"| test
  test <-->|"trial or activation to approve"| user((user answers))
  test -->|"failed: fix and rerun"| test
  test -->|"activation approved"| enabled((enabled))
  test -->|"activation declined"| inactive((inactive))
  test -->|"already active"| reported((state reported))
  test -->|"paper test"| simulated((simulation reported))
  test -->|"blocked or trial declined"| stopped((stopped))
```

## Transversal rules

- Until the user approves the trial, read the workflow's skills and data only, and run none of its steps.
