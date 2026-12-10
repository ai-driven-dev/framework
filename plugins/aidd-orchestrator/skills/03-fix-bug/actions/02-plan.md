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
  plan -->|cannot-plan| blocked
  approve -->|approved| planned
  approve -->|refused| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef capability fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  classDef box fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  class entry input
  class plan capability
  class approve wait
  class planned,blocked stop
  class plan-stage,approve-stage box
```
