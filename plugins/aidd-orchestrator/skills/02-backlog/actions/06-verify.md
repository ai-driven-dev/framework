# 06 - Verify

```mermaid
flowchart TD
  entry(["changes.md and applied.md"])
  verify[["validator agent compares the backlog with changes.md and applied.md, change by change, and checks every relation it touched, into verify.md"]]
  verified(["Backlog matches changes.md"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Backlog unreadable"])
  entry --> verify
  verify -->|matches| verified
  verify -->|findings| findings
  verify -->|repeated| repeated
  verify -->|unreadable| stopped
```
