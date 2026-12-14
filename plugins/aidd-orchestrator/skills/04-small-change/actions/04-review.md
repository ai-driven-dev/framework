# 04 - Review

```mermaid
flowchart TD
  entry(["Pushed SHA and source.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  meets["Check the diff against the Done when line of source.md"]
  approve(("Wait for outcome approval"))
  clear([Outcome cleared])
  findings([Findings to repair])
  stopped([Review unavailable])
  entry --> review
  review -->|clear| meets
  review -->|findings| findings
  review -->|unavailable| stopped
  meets -->|auto| clear
  meets -->|interactive| approve
  meets -->|unmet| findings
  approve -->|approved| clear
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```
