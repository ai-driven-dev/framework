# 03 - Implement the correction

```mermaid
flowchart TD
  entry(["Task folder, debug.md, review<br/>base, any plan and any findings."])
  subgraph brief-stage["Brief the fix"]
    direction TB
    brief["Set the expected behavior, scope<br/>and proof in a brief"]
  end
  subgraph fix-stage["Fix and prove"]
    direction TB
    implement[["executor agent captures the<br/>failing regression check,<br/>applies the plan or the smallest<br/>correction, commits it with<br/>/aidd-vcs:01-commit and runs<br/>/aidd-dev:03-assert on that SHA<br/>until it passes, into assert.md"]]
  end
  candidate-ready([Committed SHA with regression<br/>proof and passing assert.md])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Required check or permitted<br/>commit unavailable])
  entry --> brief
  brief --> implement
  implement -->|assert-passed| candidate-ready
  implement -->|scope-exceeded| needs-plan
  implement -->|contradicts-cause| diagnosis-invalidated
  implement -->|no-proof| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef capability fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  classDef box fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  class entry input
  class brief step
  class implement capability
  class candidate-ready,diagnosis-invalidated,needs-plan,blocked stop
  class brief-stage,fix-stage box
```

## Rules

- Use a dedicated fix branch and isolate unrelated staged changes.
- Stage only the correction and its regression tests.
- Restart from the pre-fix state after a rejected diagnosis and preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
- Pass the shared task folder to the executor.
