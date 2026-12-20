# 03 - Deliver

```mermaid
flowchart TD
  entry(["scope.md and pin.md"])
  refactor[["executor agent runs /aidd-dev:07-refactor on the axis of scope.md in small steps, committing each with /aidd-vcs:01-commit, never editing a pinned test of pin.md, into run.md"]]
  fix[["executor agent repairs the failures handed to it, never editing a pinned test, committing with /aidd-vcs:01-commit"]]
  push["Push the branch"]
  delivered(["Refactor pushed"])
  stopped(["Refactor blocked or push refused"])
  entry --> refactor
  refactor -->|refactored| push
  refactor -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| fix
  push -->|refused| stopped
  fix -->|repaired| push
  fix -->|blocked| stopped
```

## Rules

- A pinned test that fails after a step means the step changed behavior: revert the step, never the test.
