# 03 - Implement the correction

```mermaid
flowchart TD
  entry(["Task folder, debug.md, review<br/>base, any plan and any findings."])
  subgraph brief-stage["Brief the fix"]
    direction TB
    brief["Set the expected behavior, scope<br/>and proof in a brief"]
  end
  subgraph fix-stage["Fix each phase, then assert apart"]
    direction TB
    implement[["executor agent, fresh for each<br/>phase and each repair, captures<br/>the failing regression check,<br/>applies the next phase of plan.md<br/>only, the smallest correction, or<br/>the repair of the failures in<br/>assert.md, never runs<br/>/aidd-dev:03-assert, and commits<br/>with /aidd-vcs:01-commit"]]
    assert[["validator agent, which wrote no<br/>code, runs /aidd-dev:03-assert on<br/>the committed SHA and records each<br/>failure without fixing it, into<br/>assert.md"]]
  end
  candidate-ready([Committed SHA with regression<br/>proof and passing assert.md])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Required check or permitted<br/>commit unavailable, or an assert<br/>failure back after its repair])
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

- Use a dedicated fix branch and isolate unrelated staged changes.
- Stage only the correction and its regression tests.
- Restart from the pre-fix state after a rejected diagnosis and preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
- Pass the shared task folder to the executor.
