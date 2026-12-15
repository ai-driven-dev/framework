# 02 - Deliver

```mermaid
flowchart TD
  entry(["source.md"])
  build[["executor agent makes the change of source.md and meets its Done when line, committing with /aidd-vcs:01-commit"]]
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch and wait for its result"]
  delivered([Change pushed])
  stopped([Build blocked or push refused])
  entry --> build
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| delivered
  push -->|hook| fix
  push -->|refused| stopped
  fix -->|repaired| push
  fix -->|blocked| stopped
```
