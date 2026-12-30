---
name: evals
description: Use when the user wants to run or write the evals that measure a skill or a flow on real models, not for unit tests or contracts
argument-hint: run | write
---

# Evals

```mermaid
flowchart LR
  request([request]) -->|"a new or changed case"| write["read actions/01-write.md"]
  request -->|"measure"| run["read actions/02-run.md"]
  write --> run
  run -->|"a failure repeats"| write
  run -->|"cases pass"| done([scores reported])
```

## Transversal rules

- Runs spend tokens: state the cases, runs and models, and wait for a go.
