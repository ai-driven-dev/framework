# 05 - Assert

```mermaid
flowchart TD
  entry(["Committed SHA, plan.md and pin.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the committed SHA into assert.md"]]
  cleared(["Proven"])
  findings(["Findings"])
  repeated(["Findings back after their fix"])
  stopped(["Unavailable"])
  entry --> assert
  assert -->|cleared| cleared
  assert -->|findings| findings
  assert -->|repeated| repeated
  assert -->|unavailable| stopped
  subgraph validator-agent ["validator agent"]
    assert
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class cleared,findings,repeated success
  class assert agent
  class stopped stop
```

## Rules

- Assert over the Test Scope rows of plan.md and the Agent checks, proving each pinned test of pin.md green.
- For the performance axis, measure the scope as pin.md did.
