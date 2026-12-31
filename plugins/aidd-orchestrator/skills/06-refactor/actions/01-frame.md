# 01 - Frame

```mermaid
flowchart TD
  entry(["Refactor request, and any refusal handed back"])
  take["Tell an audit report path from a plain request"]
  report["Take the audit report as the fix list"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  scope["Write the scope, the one axis (cleanup, performance or architecture) and the constraints into scope.md, then any refusal"]
  approve(("Wait for scope approval"))
  ready(["scope.md ready"])
  stopped(["Request empty, scope unclear or not one refactor"])
  entry --> take
  take -->|request| branch
  take -->|report| report
  take -->|empty| stopped
  report --> branch
  branch --> scope
  scope -->|framed| approve
  scope -->|unclear| stopped
  approve -->|auto| ready
  approve -->|approved| ready
  approve -->|refused| scope
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class ready success
  class take,report,branch,scope step
  class approve wait
  class stopped stop
```

## Rules

- Count as unclear a request for more than one axis, or one that changes behavior or hardens security, and name the flow to use.
