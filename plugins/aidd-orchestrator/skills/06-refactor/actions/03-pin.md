# 03 - Pin

```mermaid
flowchart TD
  entry(["scope.md"])
  pin[["executor agent runs /aidd-dev:06-test characterize on the scope of scope.md, committing with /aidd-vcs:01-commit auto, into pin.md"]]
  pinned(["pin.md ready"])
  stopped(["Scope uncoverable"])
  entry --> pin
  pin -->|pinned| pinned
  pin -->|blocked| stopped
  subgraph executor-agent ["executor agent"]
    pin
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class pinned success
  class pin agent
  class stopped stop
```

## Rules

- Record in pin.md the commit SHA of the tests, their output and each behavior they pin that looks wrong.
- For the performance axis, record in pin.md the baseline measurement of the scope under the project's benchmark or a timed run.
