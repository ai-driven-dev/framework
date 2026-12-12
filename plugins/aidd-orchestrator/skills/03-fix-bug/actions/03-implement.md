# 03 - Implement the correction

```mermaid
flowchart TD
  entry(["Review base, any plan and any<br/>findings."])
  subgraph brief-stage["Brief"]
    direction TB
    brief["Set the expected behavior, scope<br/>and proof in a brief"]
  end
  subgraph fix-stage["Fix, then assert"]
    direction TB
    implement[["executor agent captures the<br/>failing regression check, applies<br/>the next plan.md phase only, the<br/>smallest correction, or the repair<br/>of assert.md's failures, never runs<br/>/aidd-dev:03-assert, and commits<br/>with /aidd-vcs:01-commit"]]
    assert[["validator agent, never the<br/>author, runs /aidd-dev:03-assert on<br/>the committed SHA, into assert.md"]]
  end
  candidate-ready([Committed SHA, regression<br/>proven, assert passed])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Check or commit unavailable, or<br/>a failure back after its repair])
  entry --> brief
  brief --> implement
  implement -->|next-phase| implement
  implement -->|all-committed| assert
  implement -->|scope-exceeded| needs-plan
  implement -->|contradicts-cause| diagnosis-invalidated
  implement -.->|no-proof| blocked
  assert -->|assert-passed| candidate-ready
  assert -->|failed| implement
  assert -.->|failure-repeated| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class brief step
  class implement,assert agent
  class candidate-ready,diagnosis-invalidated,needs-plan success
  class blocked stop
```

## Rules

- Use a dedicated fix branch and stage only the correction and its regression tests.
- Restart from the pre-fix state after a rejected diagnosis and preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
- After a repair, have the assert rerun only the failed checks and those covering what changed since the previous round's Head, then the full suite once they pass.
