---
name: 02-implement
description: Writes an existing plan's code phase by phase until every acceptance criterion holds, when the user wants a plan implemented.
argument-hint: plan
---
# Implement

```mermaid
flowchart LR
  entry([plan]) --> prepare["read actions/01-prepare.md"]
  prepare --> execute["read actions/02-execute.md"]
  execute -->|"its phase done, others left"| done
  execute -->|"every phase is done"| finalize["read actions/03-finalize.md"]
  finalize --> done((done))
  prepare -->|"no plan"| stop((stop))
  execute -->|"human needed, or another scope"| stop
  finalize -->|"human needed, or another scope"| stop
```

## Transversal rules

- Speak only to ask or to give the final reply, and call tools otherwise.
- Code only: the plan is never rewritten.
- Push only when asked.
- Do what a hook asks, and never bypass one.
