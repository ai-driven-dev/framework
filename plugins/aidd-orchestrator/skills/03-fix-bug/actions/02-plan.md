# 02 - Plan the correction

```mermaid
flowchart TD
  entry(["debug.md, task folder and the<br/>scope the fix exceeds."])
  plan[["/aidd-dev:01-plan from debug.md<br/>into plan.md"]]
  approve(("Wait for plan approval"))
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
  class entry input
  class plan capability
  class approve wait
  class planned,blocked stop
```
