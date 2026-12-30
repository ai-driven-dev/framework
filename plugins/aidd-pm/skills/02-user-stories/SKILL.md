---
name: 02-user-stories
description: Produces or refines ordered User Stories from an Epic, Product Brief, PRD, or bounded request. Use when the user wants to slice, write, assess, order, or persist Stories. Not for Epics or implementation.
argument-hint: request | epic
---

# User Stories

```mermaid
flowchart LR
  source([request, Product Brief, PRD, Epic, or Stories]) --> frame --> slice --> write --> assess
  source -->|"already persisted"| finalize
  assess -->|"reshape"| slice
  assess --> estimation --> order --> finalize
  order -->|"reslice"| slice
  finalize -->|"revise"| write
  finalize -->|"authorized"| done([User Stories])
```

## Actions

Run the flow above. Read only the next action file.

| Action     | Does                                      |
| ---------- | ----------------------------------------- |
| [01-frame.md](actions/01-frame.md) | resolve the source and Story scope        |
| [02-slice.md](actions/02-slice.md) | find vertical deliverable slices          |
| [03-write.md](actions/03-write.md) | write Stories and acceptance              |
| [04-assess.md](actions/04-assess.md) | determine readiness and blockers          |
| [05-estimation.md](actions/05-estimation.md) | estimate only when applicable             |
| [06-order.md](actions/06-order.md) | order only when useful                    |
| [07-finalize.md](actions/07-finalize.md) | approve, persist, or transition           |

## Transversal rules

- Keep product and lifecycle decisions with the user.
- Separate evidence, decisions, and assumptions.
- Preserve source links and existing edits.
- Ask natural questions; never expose actions, references, or unchanged state.
- Require explicit approval or caller-provided bounded authority before any write.
- Draft only after actor, need, and outcome are explicit in the source or confirmed.
