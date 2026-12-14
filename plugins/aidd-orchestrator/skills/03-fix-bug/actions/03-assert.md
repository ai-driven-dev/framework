# 03 - Assert

```mermaid
flowchart TD
  entry(["SHA and debug.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the pushed SHA, proving the regression test red without the fix and green with it, into assert.md"]]
  cleared([Proven])
  findings([Findings])
  repeated([Findings already repaired])
  stopped([Unavailable])
  entry --> assert
  assert -->|cleared| cleared
  assert -->|findings| findings
  assert -->|repeated| repeated
  assert -->|unavailable| stopped
```
