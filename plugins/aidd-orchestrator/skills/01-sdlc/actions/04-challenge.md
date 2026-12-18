# 04 - Challenge

```mermaid
flowchart TD
  entry(["SHA and spec.md"])
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the SHA range for each Done-when met and no Non-goal of spec.md changed, hidden or removed, reporting nothing outside the ticket, into challenge.md"]]
  approve(("Wait for outcome approval"))
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Spec wrong or challenge unavailable"])
  entry --> challenge
  challenge -->|met| approve
  challenge -->|findings| findings
  challenge -->|repeated| repeated
  challenge -->|spec-wrong| stopped
  challenge -->|unavailable| stopped
  approve -->|auto| cleared
  approve -->|approved| cleared
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```

## Rules

- A refusal that changes what to build is `refused-scope`, and any other refusal is `refused`.
