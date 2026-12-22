# 03 - Deliver

```mermaid
flowchart TD
  entry(["scope.md and pin.md"])
  refactor[["executor agent runs /aidd-dev:07-refactor on the axis of scope.md, given any baseline of pin.md, in small steps, committing each with /aidd-vcs:01-commit"]]
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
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
