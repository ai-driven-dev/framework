# 03 - Review

```mermaid
flowchart TD
  entry(["Pushed SHA"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the SHA range into review.md"]]
  clear([Code cleared])
  findings([Code findings])
  stopped([Review unavailable])
  entry --> review
  review -->|clear| clear
  review -->|findings| findings
  review -->|unavailable| stopped
```
