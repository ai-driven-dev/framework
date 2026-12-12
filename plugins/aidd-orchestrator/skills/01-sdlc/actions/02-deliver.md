# 02 - Deliver the candidate

```mermaid
flowchart TD
  entry(["Contract and any findings or<br/>refused outcome"])
  subgraph plan-stage["Plan"]
    direction TB
    triage["Route the entry by what it<br/>carries"]
    plan[["/aidd-dev:01-plan from spec.md<br/>into plan.md"]]
    approve(("Wait for plan approval"))
    explain["Show where the plan already<br/>carries the refused point"]
  end
  subgraph execute-stage["Execute, then assert"]
    direction TB
    batch[["/aidd-dev:10-batch repairs the<br/>independent findings in parallel"]]
    executor[["executor agent runs<br/>/aidd-dev:02-implement on the next<br/>plan.md phase only, or on the open<br/>findings or assert.md failures,<br/>never /aidd-dev:03-assert, then<br/>commits and pushes with<br/>/aidd-vcs:01-commit, into run.md"]]
    assert[["validator agent, never the<br/>author, runs /aidd-dev:03-assert<br/>on the pushed SHA, into assert.md"]]
  end
  candidate-committed([Pushed candidate, assert<br/>passed])
  contract-gap([Contract not plannable or<br/>buildable as written])
  stopped([Check, commit or push<br/>unavailable, or a failure back<br/>after its repair])
  entry --> triage
  triage -->|new-spec| plan
  triage -->|independent-findings| batch
  triage -->|dependent-findings| executor
  plan -->|auto| executor
  plan -->|interactive| approve
  plan -->|unplannable| contract-gap
  approve -->|approved| executor
  approve -->|refused| plan
  approve -->|names-what-it-carries| explain
  explain --> approve
  batch --> executor
  executor -->|next-phase| executor
  executor -->|all-pushed| assert
  executor -->|contract-gap| contract-gap
  executor -.->|blocked| stopped
  assert -->|passed| candidate-committed
  assert -->|failed| executor
  assert -.->|failure-repeated| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class triage,explain step
  class plan,batch skill
  class approve wait
  class executor,assert agent
  class candidate-committed,contract-gap success
  class stopped stop
```

## Rules

- Batch only findings that touch disjoint files, and repair the others together.
- Run only the checks in the `Agent` rows of the project memory's coding assertions, in an executor only its Test Scope's tests and those covering the files it changed.
- After a repair, have the assert rerun only the failed checks and those covering what changed since the previous round's Head, then the full suite once they pass.
- Brief every executor with the project memory's coding assertions and the rules of the files it touches.
- Assert architecture conformance whenever the project documents its architecture.
