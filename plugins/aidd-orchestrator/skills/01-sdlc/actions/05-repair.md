# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the findings, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  back["Return to the stage that raised the findings"]
  review-repaired([Review findings repaired])
  challenge-repaired([Challenge findings repaired])
  stopped([Repair blocked or push refused])
  entry --> fix
  fix -->|repaired| push
  fix -->|blocked| stopped
  push -->|pushed| back
  push -->|refused| stopped
  back -->|review| review-repaired
  back -->|challenge| challenge-repaired
```
