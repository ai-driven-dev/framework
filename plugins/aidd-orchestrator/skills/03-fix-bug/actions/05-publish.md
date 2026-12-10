# 05 - Open a draft pull request

```mermaid
flowchart TD
  entry(["Approved commit, fix branch,<br/>reports, task folder and any<br/>issue reference."])
  subgraph reports-stage["Check the reports"]
    direction TB
    artifacts["Check that the task folder holds<br/>debug.md, and assert.md and<br/>review.md for the approved SHA"]
  end
  subgraph push-stage["Push the task folder"]
    direction TB
    reports[["/aidd-vcs:01-commit the task<br/>folder and push the branch"]]
    verify["Check that the pushed tip is the<br/>approved SHA plus only task<br/>folder commits"]
  end
  subgraph draft-stage["Open the draft"]
    direction TB
    lookup["Look for an existing draft on<br/>the pushed branch"]
    pr[["/aidd-vcs:02-pull-request opens<br/>the draft with the head and base<br/>SHAs pinned, approved in advance<br/>in auto"]]
  end
  debug-report-missing([debug.md missing])
  assert-report-missing([assert.md missing for the<br/>approved SHA])
  review-report-missing([review.md missing for the<br/>approved SHA])
  published([Draft for the approved SHA])
  blocked([Publication blocked with<br/>completed effects reported])
  entry --> artifacts
  artifacts -->|complete| reports
  artifacts -.->|still-missing| blocked
  artifacts -->|debug-report-missing| debug-report-missing
  artifacts -->|assert-report-missing| assert-report-missing
  artifacts -->|review-report-missing| review-report-missing
  reports -->|pushed| verify
  reports -.->|failed| blocked
  verify -->|matches| lookup
  verify -.->|code-changed| blocked
  lookup -->|draft-exists| published
  lookup -->|no-draft| pr
  pr -->|opened| published
  pr -.->|refused-or-failed| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class artifacts,verify,lookup step
  class reports,pr skill
  class debug-report-missing,assert-report-missing,review-report-missing,published success
  class blocked stop
```

## Rules

- Take still-missing when flow.json already records a missing-report route from Publish.
- Once `route published` is accepted, commit and push the task folder, so flow.json records the end it reached.
- Give the draft the issue reference and reproduction, regression and gate evidence.
