# 04 - Open the draft pull request

```mermaid
flowchart TD
  entry(["Trusted candidate SHA and the<br/>review's notes"])
  subgraph reports-stage["Reports"]
    direction TB
    artifacts["Check the task folder holds<br/>source.md, run.md, assert.md and<br/>review.md for the candidate"]
  end
  subgraph ship-stage["Ship"]
    direction TB
    commit[["/aidd-vcs:01-commit the task<br/>folder and push the branch"]]
    verify["Check the pushed tip is the<br/>candidate SHA plus only task<br/>folder commits"]
    pr[["/aidd-vcs:02-pull-request, auto in<br/>auto mode, opens the draft with the<br/>review's notes, source.md's<br/>assumptions and the artifact list"]]
  end
  published([Draft pull request URL])
  candidate-changed([Code changed after the<br/>candidate SHA])
  deliver-report-missing([run.md or assert.md missing])
  check-report-missing([review.md missing])
  stopped([source.md missing, a report<br/>still missing, or commit, push or<br/>pull request failed])
  entry --> artifacts
  artifacts -->|complete| commit
  artifacts -->|deliver-report-missing| deliver-report-missing
  artifacts -->|check-report-missing| check-report-missing
  artifacts -.->|still-missing| stopped
  commit -->|pushed| verify
  commit -.->|failed| stopped
  verify -->|matches| pr
  verify -->|code-changed| candidate-changed
  pr -->|opened| published
  pr -.->|failed| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class artifacts,verify step
  class commit,pr skill
  class published,candidate-changed,deliver-report-missing,check-report-missing success
  class stopped stop
```

## Rules

- Take still-missing when source.md is missing, or when flow.json already records a missing-report route from Publish.
