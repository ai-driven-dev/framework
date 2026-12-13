# 05 - Open a draft pull request

```mermaid
flowchart TD
  entry(["Approved SHA, fix branch and<br/>any issue reference."])
  subgraph reports-stage["Reports"]
    direction TB
    artifacts["Check the task folder's reports<br/>for the approved SHA"]
  end
  subgraph ship-stage["Ship"]
    direction TB
    reports[["/aidd-vcs:01-commit the task<br/>folder and push the branch"]]
    verify["Check nothing outside the task<br/>folder changed: git diff --quiet<br/>{candidate} HEAD -- . ':(exclude){task folder}'"]
    pr[["/aidd-vcs:02-pull-request, auto<br/>in auto mode, opens the draft with the<br/>issue reference, the evidence and<br/>the pinned head and base SHAs"]]
  end
  debug-report-missing([debug.md missing])
  assert-report-missing([assert.md missing for the<br/>approved SHA])
  review-report-missing([review.md missing for the<br/>approved SHA])
  published([Draft for the approved SHA])
  candidate-changed([Code changed after the<br/>approved SHA])
  blocked([Publication blocked, effects<br/>reported])
  entry --> artifacts
  artifacts -->|complete| reports
  artifacts -.->|still-missing| blocked
  artifacts -->|debug-report-missing| debug-report-missing
  artifacts -->|assert-report-missing| assert-report-missing
  artifacts -->|review-report-missing| review-report-missing
  reports -->|pushed| verify
  reports -.->|failed| blocked
  verify -->|matches| pr
  verify -->|code-changed| candidate-changed
  pr -->|opened| published
  pr -.->|refused-or-failed| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class artifacts,verify step
  class reports,pr skill
  class debug-report-missing,assert-report-missing,review-report-missing,published,candidate-changed success
  class blocked stop
```
