# 02 - Deliver

```mermaid
flowchart TD
  entry(["triage.md"])
  conflict["Conflict with the base"]
  merge[["/aidd-vcs:05-resolve-conflict after merging the base into the branch"]]
  merged[["/aidd-vcs:01-commit the merge"]]
  triage["A fix needing a design decision, a plain fix or no fix"]
  plan[["/aidd-dev:01-plan from triage.md, writing plan.md"]]
  approve(("Wait for plan approval"))
  build[["executor agent fixes each fix group of triage.md in its own commit using /aidd-vcs:01-commit, running /aidd-dev:02-implement on plan.md when it exists"]]
  delivered(["Fixes committed"])
  unchanged(["No fix to deliver"])
  stopped(["Merge needs a human decision, plan impossible or build blocked"])
  entry --> conflict
  conflict -->|conflict| merge
  conflict -->|none| triage
  merge -->|resolved| merged
  merge -->|decision-needed| stopped
  merged -->|committed| triage
  merged -->|refused| stopped
  triage -->|design| plan
  triage -->|plain| build
  triage -->|none| unchanged
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| build
  approve -->|approved| build
  approve -->|refused| plan
  build -->|built| delivered
  build -->|blocked| stopped
```
