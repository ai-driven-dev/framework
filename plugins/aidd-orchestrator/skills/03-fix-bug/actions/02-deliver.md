# 02 - Deliver

```mermaid
flowchart TD
  entry(["debug.md"])
  triage["Take a fix that needs a design decision to a plan, and a plain fix to the build"]
  plan[["/aidd-dev:01-plan from debug.md"]]
  approve(("Wait for plan approval"))
  build[["executor agent writes the regression test of debug.md red, then the fix, running /aidd-dev:02-implement when a plan exists, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  delivered([Fix pushed])
  stopped([Plan impossible or build blocked])
  entry --> triage
  triage -->|design| plan
  triage -->|plain| build
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| build
  approve -->|approved| build
  approve -->|refused| plan
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| delivered
  push -->|refused| build
```
