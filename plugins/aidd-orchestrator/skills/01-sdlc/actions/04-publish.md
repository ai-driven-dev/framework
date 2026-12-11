# 04 - Open the draft pull request

```mermaid
flowchart TD
  entry(["Trusted outcome, its notes, the<br/>candidate SHA, the branch and<br/>the task folder"])
  subgraph reports-stage["Check the reports"]
    direction TB
    artifacts["Check that the task folder holds<br/>source.md, spec.md, plan.md,<br/>assert.md, review.md and<br/>challenge.md for the candidate<br/>SHA, or for a small source.md<br/>run.md, assert.md and review.md"]
  end
  subgraph ship-stage["Ship the reviewed candidate"]
    direction TB
    commit[["/aidd-vcs:01-commit the task<br/>folder and push the branch"]]
    verify["Check that the pushed tip is the<br/>candidate SHA plus only task<br/>folder commits"]
    pr[["/aidd-vcs:02-pull-request opens<br/>the draft with the notes, the<br/>assumptions of source.md and the<br/>artifact list, approved in<br/>advance in auto"]]
  end
  published([Draft pull request URL for the<br/>checked candidate])
  candidate-changed([Pushed tip changes code after<br/>the candidate SHA])
  frame-report-missing([source.md or spec.md missing])
  deliver-report-missing([plan.md or assert.md missing for<br/>the candidate, or run.md for a<br/>small source.md])
  check-report-missing([review.md or challenge.md<br/>missing for the candidate, or<br/>review.md or assert.md for a<br/>small source.md])
  stopped([Commit, push or pull request<br/>unavailable, with completed<br/>effects reported])
  entry --> artifacts
  artifacts -->|complete| commit
  artifacts -.->|still-missing| stopped
  artifacts -->|frame-report-missing| frame-report-missing
  artifacts -->|deliver-report-missing| deliver-report-missing
  artifacts -->|check-report-missing| check-report-missing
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
  class published,candidate-changed,frame-report-missing,deliver-report-missing,check-report-missing success
  class stopped stop
```

## Rules

- Take still-missing when flow.json already records a missing-report route from Publish.
