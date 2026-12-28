# 04 - Decide

```mermaid
flowchart TD
  entry(["snapshot.md, proposals.md, refinement.md, and any refusal of applied.md"])
  order["Order the backlog by the method of aidd_docs/memory/backlog.md"]
  write["Write every change from proposals.md, refinement.md, the order and any refusal of applied.md, or none, into changes.md"]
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
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class approved,empty success
  class order,write,any step
  class approve wait
  class auto,stopped stop
```

## Rules

- Without a method in aidd_docs/memory/backlog.md, order by value plus urgency plus risk reduction over size, a blocker before what it blocks.
- Write each change with its item, operation, owning aidd-pm skill, before, after and evidence.
- After approval, drop from changes.md each change the user did not approve, a group whole or one change at a time.
- Write each change so the user can approve it as it stands, and ask any open question at the wait, never inside a change.
- Write each before and after in the statuses and fields its owning aidd-pm skill defines.
