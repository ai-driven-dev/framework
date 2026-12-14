# 04 - Review

```mermaid
flowchart TD
  entry(["Pushed SHA"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  approve(("Wait for outcome approval"))
  clear([Outcome cleared])
  findings([Code findings])
  stopped([Cause wrong or review unavailable])
  entry --> review
  review -->|auto| clear
  review -->|interactive| approve
  review -->|findings| findings
  review -->|cause-wrong| stopped
  review -->|unavailable| stopped
  approve -->|approved| clear
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```
