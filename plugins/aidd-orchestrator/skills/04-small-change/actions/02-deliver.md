# 02 - Deliver

```mermaid
flowchart TD
  entry(["source.md"])
  build[["executor agent makes the change of source.md and meets its Done when line, committing with /aidd-vcs:01-commit"]]
  delivered([Change committed])
  stopped([Build blocked])
  entry --> build
  build -->|built| delivered
  build -->|blocked| stopped
```
