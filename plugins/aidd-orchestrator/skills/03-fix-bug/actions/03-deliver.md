# 03 - Deliver

```mermaid
flowchart TD
  entry(["plan.md, or the findings handed back"])
  group["Group the plan phases, or take the findings handed back as one group"]
  build[["executor agent runs /aidd-dev:02-implement on one plan group, or fixes the findings handed back, committing with /aidd-vcs:01-commit, into run.md"]]
  push["Push the branch"]
  delivered(["Fix pushed"])
  stopped(["Build blocked or push refused"])
  entry --> group
  group --> build
  build -->|next-group| build
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| build
  push -->|refused| stopped
  subgraph executor-agent ["executor agent"]
    build
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class delivered success
  class group,push step
  class build agent
  class stopped stop
```

## Rules

- Group together the plan phases whose Architecture projection folders overlap or that depend on each other.
- Have the executor write the regression test of debug.md red before the fix, and commit the test with the fix.
- Brief the executor with the findings, or the push hook's failure, as its Findings to answer.
