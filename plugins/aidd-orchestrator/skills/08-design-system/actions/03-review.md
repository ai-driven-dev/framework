# 03 - Review

```mermaid
flowchart TD
  entry(["worklist.md"])
  judge[["/aidd-ui:06-review on the records of worklist.md not validated"]]
  verdict(("Wait for the verdicts"))
  check["Read the status of each record of worklist.md"]
  published(["Every record validated"])
  left(["A row reopened"])
  open(["Records left to judge"])
  entry --> judge
  judge --> verdict
  verdict -->|approved| check
  verdict -->|refused| judge
  check -->|validated| published
  check -->|missing| left
  check -->|postponed| open
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class published,left success
  class check step
  class judge skill
  class verdict wait
  class open stop
```

## Rules

- Count as a verdict only what the user says after seeing the pages, never an earlier OK.
- Answer refused when one record is sent back.
