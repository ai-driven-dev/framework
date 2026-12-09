# 01 - Diagnose the bug

```mermaid
flowchart TD
  entry(["Report or issue, prior evidence and any review finding."])
  resolve["Resolve the issue reference"]
  prepare["Reuse or create the task folder and capture the review base"]
  debug[["/aidd-dev:08-debug with the symptom and evidence into debug.md"]]
  judge["Judge whether the correction fits a small fix"]
  approve(("Wait for cause approval"))
  cause-confirmed([Cause confirmed and fix fits the brief])
  needs-plan([Fix needs a design decision or coordinated work])
  blocked([Diagnostic prerequisite or evidence missing])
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
```

## Rules

- Reuse the folder for the same bug or create a unique folder under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<bug-slug>/`.
- On re-entry, use the pre-fix state if the candidate masks the symptom.
- Invoke Debug even if the report lacks reproduction steps.
- Pass debug.md and the original review base to Implement.
