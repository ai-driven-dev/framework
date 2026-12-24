# 04 - Review

```mermaid
flowchart TD
  entry(["SHA"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Review unavailable"])
  entry --> review
  review -->|cleared| cleared
  review -->|findings| findings
  review -->|repeated| repeated
  review -->|unavailable| stopped
```
