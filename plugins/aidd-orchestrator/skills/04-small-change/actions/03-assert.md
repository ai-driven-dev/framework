# 03 - Assert

```mermaid
flowchart TD
  entry(["SHA and source.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the pushed SHA against the Done-when line of source.md into assert.md"]]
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
