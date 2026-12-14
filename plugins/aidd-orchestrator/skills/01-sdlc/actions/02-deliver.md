# 02 - Deliver

```mermaid
flowchart TD
  entry(["spec.md"])
  plan[["/aidd-dev:01-plan from spec.md into plan.md"]]
  approve(("Wait for plan approval"))
  group["Group the plan phases: connected when their Architecture projection folders overlap or one depends on the other"]
  build[["executor agent runs /aidd-dev:02-implement on one group, committing with /aidd-vcs:01-commit, into run.md"]]
  assert[["validator agent runs /aidd-dev:03-assert on the committed SHA over the Test Scope rows and the Agent gates into assert.md"]]
  fix[["executor agent repairs the failures of assert.md, committing with /aidd-vcs:01-commit"]]
  delivered([Work committed])
  stopped([Plan impossible, build blocked or failure repeated])
  entry --> plan
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| group
  approve -->|approved| group
  approve -->|refused| plan
  group --> build
  build -->|next-group| group
  build -->|built| assert
  build -->|blocked| stopped
  assert -->|passed| delivered
  assert -->|failed| fix
  assert -->|repeated| stopped
  fix -->|repaired| assert
  fix -->|blocked| stopped
```

## Rules

- Run the groups one after the other, each in a fresh executor.
