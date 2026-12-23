# 03 - Refine

```mermaid
flowchart TD
  entry(["snapshot.md and proposals.md"])
  pick["Pick the named item, else at most 5 Epics or Stories nearest the top that are not ready"]
  amigos[["three reviewer agents in parallel, one per role (product, delivery, quality), each run /aidd-pm:08-three-amigos on the picked items with its role"]]
  reconcile[["/aidd-pm:08-three-amigos with the three reports"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the reconciled findings"]]
  write["Write each picked item's acceptance criteria, estimate, split and any blocking Spike, answering every finding and question, or none, into refinement.md"]
  result["An item picked"]
  refined(["refinement.md ready"])
  empty(["Nothing to refine"])
  stopped(["Refinement unavailable"])
  entry --> pick
  pick -->|picked| amigos
  pick -->|none| write
  amigos -->|assessed| reconcile
  amigos -->|unavailable| stopped
  reconcile --> challenge
  challenge -->|challenged| write
  challenge -->|unavailable| stopped
  write --> result
  result -->|yes| refined
  result -->|no| empty
```

## Rules

- Give the three agents the same snapshot of each item, and keep their disagreements explicit.
- Split a Story that fails INVEST into sibling Stories under its Epic, and turn an Epic that fits one sprint into a Story.
- Hold a Story blocked by an open Spike not ready, whatever else it meets.
