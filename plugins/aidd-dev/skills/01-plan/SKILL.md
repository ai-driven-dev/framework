---
name: 01-plan
description: Turns a request, ticket or file into a phased implementation plan, when the user wants to plan work before building it.
argument-hint: request | ticket | file
---
# Plan

```mermaid
flowchart LR
  entry([request, ticket or file]) --> capture["read actions/01-capture.md"]
  capture --> explore["read actions/02-explore.md"]
  explore -->|"the code opens a question"| explore
  explore <-->|"a decision blocks"| user((user answers))
  explore -->|"nothing blocks"| conclude["read actions/03-conclude.md"]
  conclude -->|"correct: revise, ask again"| conclude
  conclude -->|"explore more"| explore
  conclude -->|"approve"| done((done))
```

## Transversal rules

- Speak only to ask or to give the final reply, and call tools otherwise.
- Plan only: the plan files are the only files you write.
