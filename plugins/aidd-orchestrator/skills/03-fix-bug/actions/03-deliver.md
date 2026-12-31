# 03 - Deliver

```mermaid
flowchart TD
  entry(["plan.md, debug.md for a small fix, or the findings handed back"])
  launch["One worktree and branch per plan phase, or take the small fix or the findings handed back"]
  build[["executor agent runs /aidd-dev:02-implement on its own plan phase, all phases at once, committing with /aidd-vcs:01-commit auto"]]
  join["Merge the phase branches in Depends on order"]
  finish[["executor agent reconciles the merged phases with /aidd-dev:02-implement, or makes the fix itself, committing with /aidd-vcs:01-commit auto"]]
  delivered(["Fix committed"])
  stopped(["Build blocked"])
  entry --> launch
  launch -->|phases| build
  launch -->|handed-back| finish
  build -->|built| join
  build -->|blocked| stopped
  join --> finish
  finish -->|built| delivered
  finish -->|blocked| stopped
  subgraph executor-agent ["executor agent"]
    build
    finish
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class delivered success
  class launch,join step
  class build,finish agent
  class stopped stop
```

## Rules

- Launch every phase's executor at once, whatever its Depends on, each in its own worktree and branch, or one after another when the host cannot isolate a worktree.
- Have each phase executor leave a test needing a phase not merged yet to the reconciling executor.
- Merge the phase branches in Depends on order and remove their worktrees, handing a conflict unresolved to the reconciling executor with the phases that share the file.
- Have the executor write the regression test of debug.md red before the fix, and commit the test with the fix.
- Brief the executor with the findings, or the push hook's failure, as its Findings to answer.
