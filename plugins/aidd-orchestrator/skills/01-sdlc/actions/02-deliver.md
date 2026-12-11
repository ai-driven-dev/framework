# 02 - Deliver the candidate

```mermaid
flowchart TD
  entry(["spec.md, task folder, and any<br/>implementation findings or<br/>refused outcome"])
  subgraph plan-stage["Plan the delivery"]
    direction TB
    triage["Route the entry by what it<br/>carries"]
    plan[["/aidd-dev:01-plan from spec.md<br/>into plan.md"]]
    approve(("Wait for plan approval"))
    explain["Show where the plan already<br/>carries the refused point"]
  end
  subgraph execute-stage["Execute each phase, then assert apart"]
    direction TB
    batch[["/aidd-dev:10-batch repairs the<br/>independent findings in parallel"]]
    executor[["executor agent, fresh for each<br/>phase and each repair, runs<br/>/aidd-dev:02-implement on the next<br/>phase of plan.md only, or on the<br/>findings still open or the<br/>failures in assert.md, writing and<br/>running the phase's Test Scope<br/>tests, never runs<br/>/aidd-dev:03-assert, and commits and<br/>pushes with /aidd-vcs:01-commit,<br/>into run.md"]]
    assert[["validator agent, which wrote no<br/>code, runs /aidd-dev:03-assert on<br/>the pushed SHA and records each<br/>failure without fixing it, into<br/>assert.md"]]
  end
  candidate-committed([Pushed candidate SHA with<br/>plan.md and a passing assert.md<br/>for it])
  contract-gap([spec.md cannot be planned or<br/>built as written])
  stopped([Required check, commit or push<br/>unavailable, or an assert failure<br/>back after its repair])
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

- Revise the existing plan.md on a new spec, never write a second one.
- Batch only findings that touch disjoint files, and repair the others together.
- Run only the checks in the `Agent` rows of the project memory's coding assertions: the full suite once, in the assert on the pushed SHA, and in an executor only the tests of its Test Scope and those covering the files it changed, rerun after each repair.
- Brief every executor, phase or repair, alike, with the project memory's coding assertions, the rules of the files it touches and that the full suite runs once, in the assert.
- Read the `Hooks` and `CI` results, never re-run them.
- Include architecture conformance in the assertions whenever the project documents its architecture.
