# 02 - Deliver

```mermaid
flowchart TD
  entry(["triage.md"])
  conflict["Take a conflict with the base to the merge, none to the fixes"]
  merge[["/aidd-vcs:05-resolve-conflict after merging the base into the branch"]]
  decide(("Wait for the conflict decision"))
  merged[["/aidd-vcs:01-commit the merge"]]
  triage["Take a fix that needs a design decision to a plan, a plain fix to the build, and no fix to the end"]
  plan[["/aidd-dev:01-plan from triage.md"]]
  approve(("Wait for plan approval"))
  build[["executor agent fixes each fix group of triage.md in its own commit using /aidd-vcs:01-commit, running /aidd-dev:02-implement when a plan exists"]]
  delivered(["Fixes committed"])
  unchanged(["No fix to deliver"])
  stopped(["Merge undecided, plan impossible or build blocked"])
  entry --> conflict
  conflict -->|conflict| merge
  conflict -->|none| triage
  merge -->|resolved| merged
  merge -->|decision-needed| decide
  decide -->|auto| stopped
  decide -->|decided| merge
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

## Rules

- A merge alone with no fix to deliver is `unchanged`: the merge is pushed by publish.
