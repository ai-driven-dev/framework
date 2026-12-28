# 02 - Plan

```mermaid
flowchart TD
  entry(["triage.md"])
  plan[["/aidd-dev:01-plan from the fix groups and any conflict of triage.md into plan.md"]]
  approve(("Wait for plan approval"))
  planned(["plan.md approved"])
  stopped(["Plan impossible"])
  entry --> plan
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| planned
  approve -->|approved| planned
  approve -->|refused| plan
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class planned success
  class plan skill
  class approve wait
  class stopped stop
```
