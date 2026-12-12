# 03 - Check the candidate independently

```mermaid
flowchart TD
  entry(["Candidate SHA and its reports"])
  subgraph review-stage["Review"]
    direction TB
    review[["reviewer agent, after one<br/>/aidd-dev:03-assert on the candidate<br/>SHA for a small source.md, runs<br/>/aidd-dev:05-review on all three axes<br/>over the candidate diff, tracing<br/>the contract's criteria with<br/>assert.md, into review.md"]]
  end
  subgraph challenge-stage["Challenge"]
    direction TB
    challenge[["reviewer agent runs<br/>/aidd-refine:02-challenge on the<br/>outcome and the request, into<br/>challenge.md"]]
    reopen["Keep a finding only when the<br/>candidate contradicts the<br/>contract or the request's words,<br/>else note it"]
  end
  subgraph route-stage["Route"]
    direction TB
    repeat["Hold a finding an earlier<br/>round's report already lists for<br/>the user's authority"]
    route["Route each finding by what it is<br/>about"]
  end
  subgraph approve-stage["Approve"]
    direction TB
    outcome["Gather the outcome with its<br/>notes"]
    approve(("Wait for outcome approval"))
    explain["Show where the outcome already<br/>carries the refused point"]
  end
  outcome-trusted([Trusted outcome with its notes])
  small-trusted([Trusted small outcome, the<br/>review's limits as notes])
  product-findings([Product or contract findings for<br/>Frame])
  implementation-findings([Implementation findings for<br/>Deliver])
  decision-needed([Repeated finding awaiting the<br/>user's decision])
  stopped([Agent or evidence unavailable])
  entry --> review
  review -->|large-clears| challenge
  review -->|small-clears| small-trusted
  review -->|findings| repeat
  review -.->|unavailable| stopped
  challenge -->|trustworthy| outcome
  challenge -->|findings| reopen
  challenge -.->|unavailable| stopped
  reopen -->|contradicts-contract| repeat
  reopen -->|noted| outcome
  repeat -->|new| route
  repeat -.->|already-acted-on| decision-needed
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
  class reopen,repeat,route,outcome,explain step
  class approve wait
  class outcome-trusted,small-trusted,product-findings,implementation-findings success
  class decision-needed,stopped stop
```

## Rules

- Take small-clears for a small source.md, which has no challenge.
- Have the reviewer report a finding when the last round of assert.md has a Head other than the candidate SHA.
- Count a product finding as again when flow.json holds a check route with outcome product-findings.
