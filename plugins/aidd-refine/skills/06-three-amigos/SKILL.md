---
name: 06-three-amigos
description: Judges whether an idea, a need or a ticket is worth it, feasible and provable, before anyone commits to it, then merges the three views.
argument-hint: subject and role | three reports
---

# Three Amigos

```mermaid
flowchart LR
  request([request]) -->|"subject and one role"| assess["read actions/01-assess.md"]
  request -->|"three reports"| reconcile["read actions/02-reconcile.md"]
  assess --> report([one report])
  reconcile --> result([findings, conflicts, questions])
```

## Transversal rules

- Ground each finding and question in cited evidence.
- Treat a role as a way of looking, never as a human authority.
- Leave every decision to the user.
- Change no file or ticket.
- Start no agent.
