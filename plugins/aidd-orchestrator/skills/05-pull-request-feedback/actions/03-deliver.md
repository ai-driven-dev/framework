# 03 - Deliver

```mermaid
flowchart TD
  entry(["plan.md, triage.md for a small fix, or the findings handed back"])
  conflict["Conflict with the base"]
  merge[["/aidd-vcs:05-resolve-conflict after merging the base into the branch"]]
  merged[["/aidd-vcs:01-commit auto the merge"]]
  group["Group the plan phases, or take the small fix or the findings handed back as one group"]
  build[["executor agent runs /aidd-dev:02-implement on one plan group, or makes the fix itself, committing with /aidd-vcs:01-commit auto"]]
  delivered(["Fixes committed"])
  stopped(["Merge needs a human decision or build blocked"])
  entry --> conflict
  conflict -->|conflict| merge
  conflict -->|none| group
  merge -->|resolved| merged
  merge -->|decision-needed| stopped
  merged -->|committed| group
  merged -->|refused| stopped
  group --> build
  build -->|next-group| build
  build -->|built| delivered
  build -->|blocked| stopped
  subgraph executor-agent ["executor agent"]
    build
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class delivered success
  class conflict,group step
  class merge,merged skill
  class build agent
  class stopped stop
```

## Rules

- Group together the plan phases whose Architecture projection folders overlap or that depend on each other.
- Have the executor commit each fix group of triage.md on its own.
- Brief the executor with the findings, the push hook's failure or the CI failure, as its Findings to answer.
