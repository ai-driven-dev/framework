# 01 - Diagnose the bug

```mermaid
flowchart TD
  entry(["Report or issue, prior evidence<br/>and any review finding."])
  subgraph prepare-stage["Prepare the investigation"]
    direction TB
    resolve["Resolve the issue reference"]
    prepare["Reuse or create the task folder<br/>and capture the review base"]
  end
  subgraph cause-stage["Find the cause"]
    direction TB
    debug[["/aidd-dev:08-debug with the<br/>symptom and evidence into<br/>debug.md"]]
  end
  subgraph size-stage["Size the fix"]
    direction TB
    judge["Judge whether the correction<br/>fits a small fix"]
    approve(("Wait for cause approval"))
  end
  cause-confirmed([Cause confirmed and fix fits the<br/>brief])
  needs-plan([Fix needs a design decision or<br/>coordinated work])
  blocked([Diagnostic prerequisite or<br/>evidence missing])
  entry --> resolve
  resolve -->|available| prepare
  resolve -->|no-issue| prepare
  resolve -->|unavailable| blocked
  prepare --> debug
  debug -->|diagnosed| judge
  debug -->|blocked| blocked
  judge -->|small-fix-auto| cause-confirmed
  judge -->|small-fix-interactive| approve
  judge -->|needs-design| needs-plan
  approve -->|approved| cause-confirmed
  approve -->|refused| debug
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef capability fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  classDef box fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  class entry input
  class resolve,prepare,judge step
  class debug capability
  class approve wait
  class cause-confirmed,needs-plan,blocked stop
  class prepare-stage,cause-stage,size-stage box
```

## Rules

- Reuse the folder for the same bug or create a unique folder under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<bug-slug>/`.
- On re-entry, use the pre-fix state if the candidate masks the symptom.
- Invoke Debug even if the report lacks reproduction steps.
- Pass debug.md and the original review base to Implement.
