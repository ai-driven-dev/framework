# 06 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch"]
  back["Return to the stage that raised them"]
  assert-repaired(["Repaired"])
  review-repaired(["Repaired"])
  challenge-repaired(["Repaired"])
  stopped(["Blocked"])
  entry --> fix
  fix -->|repaired| push
  fix -->|blocked| stopped
  push -->|pushed| back
  push -->|hook| fix
  push -->|refused| stopped
  back -->|assert| assert-repaired
  back -->|review| review-repaired
  back -->|challenge| challenge-repaired
  subgraph executor-agent ["executor agent"]
    fix
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class assert-repaired,review-repaired,challenge-repaired success
  class push,back step
  class fix agent
  class stopped stop
```
