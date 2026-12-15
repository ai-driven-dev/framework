# 02 - Deliver

```mermaid
flowchart TD
  entry(["spec.md"])
  plan[["/aidd-dev:01-plan from spec.md into plan.md"]]
  approve(("Wait for plan approval"))
  group["Group the plan phases whose Architecture projection folders overlap or that depend on each other"]
  build[["executor agent runs /aidd-dev:02-implement on one group, committing with /aidd-vcs:01-commit, into run.md"]]
  assert[["validator agent runs /aidd-dev:03-assert on the SHA over the Test Scope rows and the Agent checks into assert.md"]]
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch and wait for its result"]
  delivered([Work pushed])
  stopped([Plan impossible, build blocked or push refused])
  entry --> plan
  plan --> approve
  plan -->|impossible| stopped
  approve -->|auto| group
  approve -->|approved| group
  approve -->|refused| plan
  group --> build
  build -->|next-group| build
  build -->|built| assert
  build -->|blocked| stopped
  assert -->|passed| push
  assert -->|failed| fix
  assert -->|repeated| push
  fix -->|repaired| assert
  fix -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| fix
  push -->|refused| stopped
```

## Rules

- Run the groups one after the other, each in a fresh executor.
