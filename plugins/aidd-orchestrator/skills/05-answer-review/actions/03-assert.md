# 03 - Assert

```mermaid
flowchart TD
  entry(["Commit range and triage.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the commit range, proving each fix of triage.md, into assert.md"]]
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
