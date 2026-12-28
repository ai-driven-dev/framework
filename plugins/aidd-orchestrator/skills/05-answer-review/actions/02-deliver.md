# 02 - Deliver

```mermaid
flowchart TD
  entry(["triage.md"])
  conflict["Conflict with the base"]
  merge[["/aidd-vcs:05-resolve-conflict after merging the base into the branch"]]
  merged[["/aidd-vcs:01-commit the merge"]]
  triage["A fix needing a design decision, a plain fix or no fix"]
  plan[["/aidd-dev:01-plan from triage.md, writing plan.md"]]
  approve(("Wait for plan approval"))
  build[["executor agent fixes each fix group of triage.md in its own commit using /aidd-vcs:01-commit, running /aidd-dev:02-implement on plan.md when it exists"]]
  delivered(["Fixes committed"])
  unchanged(["No fix to deliver"])
  stopped(["Merge needs a human decision, plan impossible or build blocked"])
  entry --> conflict
  conflict -->|conflict| merge
  conflict -->|none| triage
  merge -->|resolved| merged
  merge -->|decision-needed| stopped
  merged -->|committed| triage
  merged -->|refused| stopped
  triage -->|design| plan
  triage -->|plain| build
  triage -->|none| unchanged
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| build
  approve -->|approved| build
  approve -->|refused| plan
  build -->|built| delivered
  build -->|blocked| stopped
  subgraph executor-agent ["executor agent"]
    build
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class delivered,unchanged success
  class conflict,triage step
  class merge,merged,plan skill
  class build agent
  class approve wait
  class stopped stop
```
