---
name: 02-backlog
description: Orchestrates a product backlog end to end. Use when the user wants to ask what it holds, or to run intake, triage, refinement, review, lifecycle events, ordering, health checks, or repair. Not for one known artifact step.
argument-hint: ask | create | manage | review | refine
---

# Backlog

```mermaid
flowchart LR
  intent([ask, create, manage, review, or refine]) --> inspect
  inspect -->|"ask"| answer([answer from the read model])
  inspect -->|"create"| triage --> route
  inspect -->|"manage"| route
  inspect -->|"refine"| assess
  inspect -->|"review"| review
  route --> decide
  assess --> decide
  review --> decide
  decide -->|"revise"| route
  decide -->|"no change"| done
  decide -->|"authorize"| apply --> verify
  verify -->|"invalid"| route
  verify -->|"coherent"| done([backlog])
```

## Actions

Run the flow above. Read only the next action file.

| Action  | Does                                        |
| ------- | ------------------------------------------- |
| [01-inspect.md](actions/01-inspect.md) | resolve the scope, event, and authority   |
| [02-triage.md](actions/02-triage.md) | classify intake and detect existing work    |
| [03-review.md](actions/03-review.md) | find actionable backlog health improvements |
| [04-route.md](actions/04-route.md) | delegate proposed artifact changes          |
| [05-assess.md](actions/05-assess.md) | challenge refinement from three viewpoints  |
| [06-decide.md](actions/06-decide.md) | reconcile proposals and confirm authority   |
| [07-apply.md](actions/07-apply.md) | delegate authorized writes                  |
| [08-verify.md](actions/08-verify.md) | prove the resulting graph is coherent       |

## Transversal rules

- Keep product, lifecycle, and backlog decisions with the user.
- Delegate artifact work to its owning capability, resolved by purpose and verified as installed before delegating.
- Store each relation once, in its owning artifact.
- Ask natural questions; never expose internal routes, checks, or unchanged state.
- Change only authorized artifacts and fields.
