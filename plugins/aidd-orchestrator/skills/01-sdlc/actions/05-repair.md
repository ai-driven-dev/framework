# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  push["Push the branch and wait for its result"]
  back["Return to the stage that raised them"]
  review-repaired([Repaired])
  challenge-repaired([Repaired])
  stopped([Blocked])
  entry --> fix
  fix -->|repaired| push
  fix -->|blocked| stopped
  push -->|pushed| back
  push -->|hook| fix
  push -->|refused| stopped
  back -->|review| review-repaired
  back -->|challenge| challenge-repaired
```
