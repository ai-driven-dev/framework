# 05 - Review

```mermaid
flowchart TD
  entry(["SHA and pin.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range, checking the pinned tests of pin.md are untouched since its commit, into review.md"]]
  approve(("Wait for outcome approval"))
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Review unavailable"])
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

- A pinned test edited since the pin commit is a finding, never cleared.
- A refusal that changes what to refactor is `refused-scope`, and any other refusal is `refused`.
