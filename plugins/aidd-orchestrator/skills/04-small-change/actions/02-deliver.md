# 02 - Deliver

```mermaid
flowchart TD
  entry(["source.md"])
  build[["executor agent makes the change of source.md and meets its Done when line, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  pushed([Branch pushed])
  stopped([Build blocked or push refused])
  entry --> build
  build -->|built| push
  build -->|blocked| stopped
  push -->|pushed| pushed
  push -->|refused| stopped
```
