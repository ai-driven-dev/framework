# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the findings, committing with /aidd-vcs:01-commit"]]
  back["Return to the stage that raised them"]
  review-repaired([Review findings repaired])
  challenge-repaired([Challenge findings repaired])
  stopped([Repair blocked])
  entry --> fix
  fix -->|repaired| back
  fix -->|blocked| stopped
  back -->|review| review-repaired
  back -->|challenge| challenge-repaired
```
