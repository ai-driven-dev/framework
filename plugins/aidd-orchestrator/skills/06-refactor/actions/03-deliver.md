# 03 - Deliver

```mermaid
flowchart TD
  entry(["scope.md and pin.md"])
  refactor[["executor agent runs /aidd-dev:02-implement on the axis of scope.md against pin.md, committing each step with /aidd-vcs:01-commit"]]
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch"]
  delivered(["Refactor pushed"])
  stopped(["Refactor blocked or push refused"])
  entry --> refactor
  refactor -->|refactored| push
  refactor -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| fix
  push -->|refused| stopped
  fix -->|repaired| push
  fix -->|blocked| stopped
  subgraph executor-agent ["executor agent"]
    refactor
    fix
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class delivered success
  class push step
  class refactor,fix agent
  class stopped stop
```

## Rules

- Preserve behaviour, in small steps, tests green after each step.
