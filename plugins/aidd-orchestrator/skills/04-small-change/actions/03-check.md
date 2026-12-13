# 03 - Review the candidate independently

```mermaid
flowchart TD
  entry(["Candidate SHA, source.md and<br/>assert.md"])
  subgraph review-stage["Review"]
    direction TB
    review[["reviewer agent runs<br/>/aidd-dev:05-review on all three axes<br/>over the candidate diff against the<br/>request in source.md and assert.md,<br/>into review.md"]]
    repeat["Note a finding an earlier<br/>round's report already lists,<br/>its one repair spent"]
  end
  outcome-trusted([Trusted outcome, the review's<br/>notes kept])
  findings([Findings for Deliver])
  stopped([Agent or evidence unavailable])
  entry --> review
  review -->|clears| outcome-trusted
  review -->|findings| repeat
  review -.->|unavailable| stopped
  repeat -->|new| findings
  repeat -->|already-acted-on| outcome-trusted
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class review agent
  class repeat step
  class outcome-trusted,findings success
  class stopped stop
```

## Rules

- Take clears when no finding of review.md is critical or contradicts the request's words, and keep the others as notes.
