# 02 - Deliver the candidate

```mermaid
flowchart TD
  entry(["source.md and any findings<br/>handed back"])
  subgraph build-stage["Build, then assert"]
    direction TB
    executor[["executor agent implements the<br/>request in source.md or the open<br/>findings or assert.md failures,<br/>proves each behaviour with a test<br/>it runs, never asserts its own<br/>work, commits and pushes with<br/>/aidd-vcs:01-commit, and records it<br/>from /aidd-dev:02-implement's run<br/>template into run.md"]]
    assert[["validator agent, never the<br/>author, runs /aidd-dev:03-assert<br/>on the pushed SHA, into assert.md"]]
  end
  candidate-committed([Pushed candidate, assert<br/>passed])
  needs-sdlc([Change not small or not<br/>precise enough to build])
  stopped([Check, commit or push<br/>unavailable, or a failure back<br/>after its repair])
  entry --> executor
  executor -->|pushed| assert
  executor -.->|not-small| needs-sdlc
  executor -.->|blocked| stopped
  assert -->|passed| candidate-committed
  assert -->|failed| executor
  assert -.->|failure-repeated| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class executor,assert agent
  class candidate-committed success
  class needs-sdlc,stopped stop
```

## Rules

- Brief the executor with the project memory's coding assertions and the rules of the files it touches.
- After a repair, have the assert rerun only the failed checks and those covering what changed since the previous round's Head, then the full suite once they pass.
