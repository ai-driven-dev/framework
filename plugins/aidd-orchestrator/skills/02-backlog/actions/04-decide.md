# 04 - Decide

```mermaid
flowchart TD
  entry(["snapshot.md, proposals.md, refinement.md, and any refusal of applied.md"])
  order["Order the backlog by the method of aidd_docs/memory/backlog.md, else by value plus urgency plus risk reduction over size, a blocker before what it blocks"]
  write["Write every change, from proposals.md, refinement.md, the order and any refusal of applied.md, with its item, operation, owning aidd-pm skill, before, after and evidence, or none, into changes.md"]
  any["A change"]
  approve(("Wait for change set approval"))
  approved(["changes.md approved"])
  auto(["changes.md proposed"])
  empty(["Nothing to change"])
  stopped(["Change set refused"])
  entry --> order
  order --> write
  write --> any
  any -->|yes| approve
  any -->|no| empty
  approve -->|auto| auto
  approve -->|approved| approved
  approve -->|refused| write
  approve -->|scope-changed| stopped
```

## Rules

- After approval, drop from changes.md each change the user did not approve, a group whole or one change at a time.
- Write each change so the user can approve it as it stands, and ask any open question at the wait, never inside a change.
- Write each before and after in the statuses and fields its owning aidd-pm skill defines.
