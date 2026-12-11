# 02 - Plan the correction

```mermaid
flowchart TD
  entry(["debug.md, task folder and the<br/>scope the fix exceeds."])
  subgraph plan-stage["Plan the fix"]
    direction TB
    plan[["/aidd-dev:01-plan from debug.md<br/>into plan.md"]]
  end
  subgraph approve-stage["Approve the plan"]
    direction TB
    approve(("Wait for plan approval"))
  end
  planned([Approved plan])
  blocked([Plan refused or not producible])
  entry --> plan
  plan -->|written-auto| planned
  plan -->|written-interactive| approve
  plan -.->|cannot-plan| blocked
  approve -->|approved| planned
  approve -.->|refused| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class plan skill
  class approve wait
  class planned success
  class blocked stop
```
