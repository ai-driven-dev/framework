# 01 - Plan

```mermaid
flowchart TD
  entry(["Design request"])
  survey[["explorer agent reads aidd_docs/ui/ and the UI code into inventory.md"]]
  write["Write the work the request covers into worklist.md, one row per aidd-ui skill that designs"]
  any["A row, or something left to judge"]
  approve(("Wait for work list approval"))
  approved(["worklist.md approved"])
  auto(["worklist.md proposed"])
  empty(["Nothing to design nor judge"])
  stopped(["Design unreadable, or request dropped"])
  entry --> survey
  survey -->|read| write
  survey -->|unreadable| stopped
  write --> any
  any -->|yes| approve
  any -->|no| empty
  approve -->|auto| auto
  approve -->|approved| approved
  approve -->|refused| write
  approve -->|dropped| stopped
  subgraph explorer-agent ["explorer agent"]
    survey
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class approved,empty success
  class write,any step
  class survey agent
  class approve wait
  class auto,stopped stop
```

## Rules

- Record in inventory.md what is missing among brand, tokens, journeys and components, each sketch no screen dresses, each record not validated but a past review, and the UI code no record links.
- For a need, list its journeys, its screens and what they lack.
- For the design system, list its brand, tokens and components.
- For nothing named, list all of inventory.md.
- Leave out what only the app's code would change.
- Order the rows brand, foundations, journeys, components, screens.
- Name what is only left to judge under the rows, never as a row.
- Show the list by what the user will see, never by a file, an id or a skill.
