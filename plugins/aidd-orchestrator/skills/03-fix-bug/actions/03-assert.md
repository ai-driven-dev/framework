# 03 - Assert

```mermaid
flowchart TD
  entry(["Committed SHA and debug.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the committed SHA, proving the regression test red without the fix and green with it, into assert.md"]]
  cleared([Behavior proven])
  findings([Assert findings])
  repeated([Findings already repaired])
  stopped([Assert unavailable])
  entry --> assert
  assert -->|cleared| cleared
  assert -->|findings| findings
  assert -->|repeated| repeated
  assert -->|unavailable| stopped
```
