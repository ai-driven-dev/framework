# 02 - Deliver

```mermaid
flowchart TD
  entry(["debug.md"])
  triage["Take a fix that needs a design decision to a plan, and a plain fix to the build"]
  plan[["/aidd-dev:01-plan from debug.md"]]
  approve(("Wait for plan approval"))
  build[["executor agent writes the regression test of debug.md red, then the fix, running /aidd-dev:02-implement when a plan exists, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  pushed([Branch pushed])
  stopped([Plan impossible, build blocked or push refused])
  entry --> triage
  triage -->|design| plan
  triage -->|plain| build
  plan -->|auto| build
  plan -->|interactive| approve
  plan -->|impossible| stopped
  approve -->|approved| build
  approve -->|refused| plan
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| pushed
  push -->|refused| stopped
```
