# 05 - Apply

```mermaid
flowchart TD
  entry(["changes.md, and any findings of verify.md"])
  apply[["executor agent runs each change of changes.md not yet applied, or each finding, through its owning aidd-pm skill, into applied.md"]]
  applied(["applied.md ready"])
  refused(["A change refused, with its reason"])
  stopped(["Backlog unwritable"])
  entry --> apply
  apply -->|applied| applied
  apply -->|refused| refused
  apply -->|unwritable| stopped
  subgraph executor-agent ["executor agent"]
    apply
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class applied,refused success
  class apply agent
  class stopped stop
```

## Rules

- Run each change as already approved, and write one receipt per change into applied.md.
