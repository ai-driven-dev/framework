# 03 - Assert

```mermaid
flowchart TD
  entry(["SHA and plan.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the pushed SHA over the Test Scope rows of plan.md and the Agent checks into assert.md"]]
  cleared(["Proven"])
  findings(["Findings"])
  repeated(["Findings already repaired"])
  stopped(["Unavailable"])
  entry --> assert
  assert -->|cleared| cleared
  assert -->|findings| findings
  assert -->|repeated| repeated
  assert -->|unavailable| stopped
```
