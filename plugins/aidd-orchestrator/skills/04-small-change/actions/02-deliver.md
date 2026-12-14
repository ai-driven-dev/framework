# 02 - Deliver

```mermaid
flowchart TD
  entry(["source.md"])
  build[["executor agent makes the change of source.md and meets its Done when line, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  delivered([Change pushed])
  stopped([Build blocked])
  entry --> build
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| delivered
  push -->|refused| build
```
