# 05 - Challenge

```mermaid
flowchart TD
  entry(["SHA and spec.md"])
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the SHA range for each Done-when met and no Non-goal of spec.md changed, hidden or removed, reporting nothing outside the ticket, into challenge.md"]]
  approve(("Wait for outcome approval"))
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Spec wrong or challenge unavailable"])
  entry --> challenge
  challenge -->|met| approve
  challenge -->|findings| findings
  challenge -->|repeated| repeated
  challenge -->|spec-wrong| stopped
  challenge -->|unavailable| stopped
  approve -->|auto| cleared
  approve -->|approved| cleared
  approve -->|refused| findings
  approve -->|scope-changed| stopped
  subgraph reviewer-agent ["reviewer agent"]
    challenge
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class cleared,findings,repeated success
  class challenge agent
  class approve wait
  class stopped stop
```
