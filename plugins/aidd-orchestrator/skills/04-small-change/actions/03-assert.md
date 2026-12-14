# 03 - Assert

```mermaid
flowchart TD
  entry(["Committed SHA and source.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the committed SHA into assert.md"]]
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
