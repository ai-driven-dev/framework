# 04 - Review

```mermaid
flowchart TD
  entry(["Committed SHA and source.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  meets["Check the diff against the Done when line of source.md"]
  approve(("Wait for outcome approval"))
  cleared([Outcome cleared])
  findings([Findings to repair])
  repeated([Findings already repaired])
  stopped([Review unavailable])
  entry --> review
  review -->|clean| meets
  review -->|findings| findings
  review -->|repeated| repeated
  review -->|unavailable| stopped
  meets -->|met| approve
  meets -->|unmet| findings
  meets -->|repeated| repeated
  approve -->|auto| cleared
  approve -->|approved| cleared
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```
