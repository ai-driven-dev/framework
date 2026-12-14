# 03 - Review

```mermaid
flowchart TD
  entry(["Committed SHA"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  cleared([Code cleared])
  findings([Code findings])
  repeated([Findings already repaired])
  stopped([Review unavailable])
  entry --> review
  review -->|cleared| cleared
  review -->|findings| findings
  review -->|repeated| repeated
  review -->|unavailable| stopped
```
