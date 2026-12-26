# 05 - Repair

```mermaid
flowchart TD
  entry(["Findings handed back"])
  fix[["executor agent repairs the failures handed to it, committing with /aidd-vcs:01-commit"]]
  back["Return to the stage that raised them"]
  assert-repaired(["Repaired"])
  review-repaired(["Repaired"])
  publish-repaired(["Repaired"])
  stopped(["Blocked"])
  entry --> fix
  fix -->|repaired| back
  fix -->|blocked| stopped
  back -->|assert| assert-repaired
  back -->|review| review-repaired
  back -->|publish| publish-repaired
```
