# 05 - Review

```mermaid
flowchart TD
  entry(["SHA and pin.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range, checking the pinned tests of pin.md are untouched since its commit, into review.md"]]
  approve(("Wait for outcome approval"))
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Review unavailable"])
  entry --> review
  review -->|cleared| approve
  review -->|findings| findings
  review -->|repeated| repeated
  review -->|unavailable| stopped
  approve -->|auto| cleared
  approve -->|approved| cleared
  approve -->|refused| findings
  approve -->|scope-changed| stopped
  subgraph reviewer-agent ["reviewer agent"]
    review
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class cleared,findings,repeated success
  class review agent
  class approve wait
  class stopped stop
```
