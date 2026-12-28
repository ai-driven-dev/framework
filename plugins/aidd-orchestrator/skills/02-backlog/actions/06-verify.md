# 06 - Verify

```mermaid
flowchart TD
  entry(["changes.md and applied.md"])
  verify[["validator agent compares the backlog with changes.md and applied.md, change by change, and checks every relation it touched, into verify.md"]]
  verified(["Backlog matches changes.md"])
  findings(["Findings"])
  repeated(["Findings back after their fix"])
  stopped(["Backlog unreadable"])
  entry --> verify
  verify -->|matches| verified
  verify -->|findings| findings
  verify -->|repeated| repeated
  verify -->|unreadable| stopped
  subgraph validator-agent ["validator agent"]
    verify
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class verified,findings success
  class verify agent
  class repeated,stopped stop
```
