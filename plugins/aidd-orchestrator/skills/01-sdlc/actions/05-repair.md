# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the findings, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  back["Return to the stage that raised them"]
  review-repaired([Repaired])
  challenge-repaired([Repaired])
  stopped([Blocked])
  entry --> fix
  fix -->|repaired| push
  fix -->|blocked| stopped
  push -->|pushed| back
  push -->|refused| fix
  back -->|review| review-repaired
  back -->|challenge| challenge-repaired
```
