# 02 - Deliver

```mermaid
flowchart TD
  entry(["debug.md"])
  triage["Fix needs a design decision or is plain"]
  plan[["/aidd-dev:01-plan from debug.md, writing plan.md"]]
  approve(("Wait for plan approval"))
  build[["executor agent writes the regression test of debug.md red, then the fix, running /aidd-dev:02-implement on plan.md when it exists, committing the test with the fix using /aidd-vcs:01-commit"]]
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch"]
  delivered(["Fix pushed"])
  stopped(["Plan impossible, build blocked or push refused"])
  entry --> triage
  triage -->|design| plan
  triage -->|plain| build
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| build
  approve -->|approved| build
  approve -->|refused| plan
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| fix
  push -->|refused| stopped
  fix -->|repaired| push
  fix -->|blocked| stopped
  subgraph executor-agent ["executor agent"]
    build
    fix
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class delivered success
  class triage,push step
  class plan skill
  class build,fix agent
  class approve wait
  class stopped stop
```
