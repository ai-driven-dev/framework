# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the findings, committing with /aidd-vcs:01-commit"]]
  back["Return to the stage that raised them"]
  assert-repaired([Assert findings repaired])
  review-repaired([Review findings repaired])
  stopped([Repair blocked])
  entry --> fix
  fix -->|repaired| back
  fix -->|blocked| stopped
  back -->|assert| assert-repaired
  back -->|review| review-repaired
```
