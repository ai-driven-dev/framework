# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the findings, committing with /aidd-vcs:01-commit"]]
  push[["/aidd-vcs:01-commit push the branch"]]
  back["Return to the stage that raised the findings"]
  assert-repaired([Assert findings repaired])
  review-repaired([Review findings repaired])
  stopped([Repair blocked or push refused])
  entry --> fix
  fix -->|repaired| push
  fix -->|blocked| stopped
  push -->|pushed| back
  push -->|refused| stopped
  back -->|assert| assert-repaired
  back -->|review| review-repaired
```
