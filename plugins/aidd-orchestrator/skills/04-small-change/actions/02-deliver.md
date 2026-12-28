# 02 - Deliver

```mermaid
flowchart TD
  entry(["source.md, or the findings handed back"])
  build[["executor agent makes the change of source.md, or fixes the findings handed back, committing with /aidd-vcs:01-commit"]]
  push["Push the branch"]
  delivered(["Change pushed"])
  stopped(["Build blocked or push refused"])
  entry --> build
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
  class push step
  class build agent
  class stopped stop
```

## Rules

- Have the executor meet the Done-when line of source.md.
- Brief the executor with the findings, or the push hook's failure, as its Findings to answer.
