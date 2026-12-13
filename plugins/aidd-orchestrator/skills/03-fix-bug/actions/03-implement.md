# 03 - Implement the correction

```mermaid
flowchart TD
  entry(["Review base, any plan and any<br/>findings."])
  subgraph brief-stage["Brief"]
    direction TB
    brief["Brief the expected behavior,<br/>scope and proof"]
  end
  subgraph fix-stage["Fix, then assert"]
    direction TB
    phase[["executor agent runs<br/>/aidd-dev:02-implement on the next<br/>plan.md phase, into run.md"]]
    fix[["executor agent captures the<br/>failing regression check,<br/>applies the smallest correction or<br/>repairs assert.md's failures"]]
    assert[["validator agent, never the<br/>author, runs /aidd-dev:03-assert on<br/>the pushed SHA, into assert.md"]]
  end
  candidate-ready([Pushed SHA, regression<br/>proven, assert passed])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Check, commit or push unavailable, or<br/>a repeated failure])
  entry --> brief
  brief -->|planned| phase
  brief -->|direct| fix
  phase -->|next-phase| phase
  phase -->|all-pushed| assert
  fix -->|pushed| assert
  phase -->|scope-exceeded| needs-plan
  fix -->|scope-exceeded| needs-plan
  phase -->|contradicts-cause| diagnosis-invalidated
  fix -->|contradicts-cause| diagnosis-invalidated
  phase -.->|no-proof| blocked
  fix -.->|no-proof| blocked
  assert -->|assert-passed| candidate-ready
  assert -->|failed| fix
  assert -.->|failure-repeated| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class brief step
  class phase,fix,assert agent
  class candidate-ready,diagnosis-invalidated,needs-plan success
  class blocked stop
```

## Rules

- Have every executor commit with /aidd-vcs:01-commit, pushing after its last commit, never /aidd-dev:03-assert.
- Use a dedicated fix branch and stage only the correction and its regression tests.
- Preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
