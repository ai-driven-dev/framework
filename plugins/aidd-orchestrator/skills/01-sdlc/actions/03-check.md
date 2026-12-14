# 03 - Check the candidate independently

```mermaid
flowchart TD
  entry(["Candidate SHA and its reports"])
  rerun["Pick the stage"]
  subgraph review-stage["Review"]
    direction TB
    review[["reviewer agent runs<br/>/aidd-dev:05-review on the code axis<br/>over the candidate diff, into<br/>review.md"]]
  end
  subgraph challenge-stage["Challenge"]
    direction TB
    challenge[["reviewer agent runs<br/>/aidd-refine:02-challenge on the diff<br/>against the request: each outcome<br/>covered, no spec.md non-goal<br/>contradicting it, nothing outside it<br/>changed, hidden or removed, into<br/>challenge.md"]]
  end
  subgraph route-stage["Route"]
    direction TB
    repeat["Note a finding an earlier<br/>round's report already lists,<br/>its one repair spent"]
    route["Route each finding by what it is<br/>about"]
  end
  subgraph approve-stage["Approve"]
    direction TB
    outcome["Gather the outcome with its<br/>notes"]
    approve(("Wait for outcome approval"))
    explain["Show where the outcome already<br/>carries the refused point"]
  end
  outcome-trusted([Trusted outcome with its notes])
  product-findings([Product or contract findings for<br/>Frame])
  implementation-findings([Implementation findings for<br/>Deliver])
  decision-needed([Repeated finding awaiting the<br/>user's decision])
  stopped([Agent or evidence unavailable])
  entry --> rerun
  rerun -->|first-or-code| review
  rerun -->|ticket-repaired| challenge
  review -->|clears| challenge
  review -->|repair-cleared| outcome
  review -->|findings| repeat
  review -.->|unavailable| stopped
  challenge -->|trustworthy| outcome
  challenge -->|findings| route
  challenge -.->|unavailable| stopped
  repeat -->|new| route
  repeat -->|already-acted-on| challenge
  route -->|product-first| product-findings
  route -.->|product-again-auto| decision-needed
  route -->|product-again-interactive| product-findings
  route -->|implementation| implementation-findings
  outcome -->|auto| outcome-trusted
  outcome -->|interactive| approve
  approve -->|approved| outcome-trusted
  approve -->|refused-build| implementation-findings
  approve -->|refused-scope| product-findings
  approve -->|names-what-it-carries| explain
  explain --> approve
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class review,challenge agent
  class rerun,repeat,route,outcome,explain step
  class approve wait
  class outcome-trusted,product-findings,implementation-findings success
  class decision-needed,stopped stop
```

## Rules

- Take clears when no finding of review.md or challenge.md is critical or contradicts the contract or the request's words, and keep the others as notes.
- Rerun only the stage a repair answers, a cleared stage staying cleared.
- Count a product finding as again when flow.json holds a check route with outcome product-findings.
