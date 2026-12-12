# 03 - Check the candidate independently

```mermaid
flowchart TD
  entry(["spec.md, plan.md and assert.md,<br/>or a small source.md, candidate<br/>SHA and task folder"])
  subgraph review-stage["Review independently"]
    direction TB
    review[["reviewer agent, first running<br/>/aidd-dev:03-assert once on the<br/>candidate SHA for a small<br/>source.md and recording each<br/>failure without fixing it, runs<br/>/aidd-dev:05-review with all three<br/>axes, code, functional and<br/>relevancy, on the candidate diff,<br/>tracing spec.md's criteria, or a<br/>small source.md's, with assert.md<br/>for the candidate SHA, into<br/>review.md"]]
  end
  subgraph challenge-stage["Challenge the outcome"]
    direction TB
    challenge[["reviewer agent runs<br/>/aidd-refine:02-challenge on the<br/>outcome and the request, into<br/>challenge.md"]]
    reopen["Keep a finding only when the<br/>candidate contradicts the<br/>contract or the request's own<br/>words, else carry it onto the<br/>request as a note or an<br/>assumption"]
  end
  subgraph route-stage["Route the result"]
    direction TB
    repeat["Hold a finding an earlier<br/>round's report already lists for<br/>the user's authority"]
    route["Route each finding by what it is<br/>about"]
  end
  subgraph approve-stage["Approve the outcome"]
    direction TB
    outcome["Gather the outcome with its<br/>notes"]
    approve(("Wait for outcome approval"))
    explain["Show where the outcome already<br/>carries the refused point"]
  end
  outcome-trusted([Trusted outcome with its notes])
  small-trusted([Trusted small outcome with the<br/>review's limits as its notes])
  product-findings([Product or contract findings for<br/>Frame])
  implementation-findings([Implementation findings for<br/>Deliver])
  decision-needed([A finding already acted on<br/>awaits the user's decision])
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

- Take small-clears for a small source.md: it has no challenge and ends at small-trusted.
- Start a fresh agent for each call of each round.
- Have the reviewer report a finding when the last round of assert.md has a Head other than the candidate SHA.
- Count a product finding as again when flow.json holds a check route with outcome product-findings.
