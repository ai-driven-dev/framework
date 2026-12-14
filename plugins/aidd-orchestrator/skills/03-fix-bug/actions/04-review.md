# 04 - Review

```mermaid
flowchart TD
  entry(["Committed SHA"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  approve(("Wait for outcome approval"))
  cleared([Outcome cleared])
  findings([Code findings])
  repeated([Findings already repaired])
  stopped([Cause wrong or review unavailable])
  entry --> review
  review -->|clean| approve
  review -->|findings| findings
  review -->|repeated| repeated
  review -->|cause-wrong| stopped
  review -->|unavailable| stopped
  approve -->|auto| cleared
  approve -->|approved| cleared
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```
