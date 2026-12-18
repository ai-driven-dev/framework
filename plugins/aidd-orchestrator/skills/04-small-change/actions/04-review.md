# 04 - Review

```mermaid
flowchart TD
  entry(["SHA and source.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  approve(("Wait for outcome approval"))
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Unavailable"])
  entry --> review
  review -->|cleared| approve
  review -->|findings| findings
  review -->|repeated| repeated
  review -->|unavailable| stopped
  approve -->|auto| cleared
  approve -->|approved| cleared
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```

## Rules

- A refusal that changes what to build is `refused-scope`, and any other refusal is `refused`.
