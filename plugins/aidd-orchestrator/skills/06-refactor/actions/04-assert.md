# 04 - Assert

```mermaid
flowchart TD
  entry(["SHA and pin.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the pushed SHA, proving each pinned test of pin.md green and the project's agent checks, into assert.md"]]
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
