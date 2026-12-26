# 02 - Deliver

```mermaid
flowchart TD
  entry(["spec.md"])
  plan[["/aidd-dev:01-plan from spec.md into plan.md"]]
  approve(("Wait for plan approval"))
  group["Group the plan phases whose Architecture projection folders overlap or that depend on each other"]
  build[["executor agent runs /aidd-dev:02-implement on one group, committing with /aidd-vcs:01-commit, into run.md"]]
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch"]
  delivered(["Work pushed"])
  stopped(["Plan impossible, build or fix blocked, or push refused"])
  entry --> plan
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| group
  approve -->|approved| group
  approve -->|refused| plan
  group --> build
  build -->|next-group| build
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| fix
  push -->|refused| stopped
  fix -->|repaired| push
  fix -->|blocked| stopped
```
