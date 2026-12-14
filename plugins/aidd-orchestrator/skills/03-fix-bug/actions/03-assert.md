# 03 - Assert

```mermaid
flowchart TD
  entry(["Pushed SHA and debug.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the pushed SHA, proving the regression test red without the fix and green with it, into assert.md"]]
  clear([Behavior proven])
  findings([Assert findings])
  stopped([Assert unavailable])
  entry --> assert
  assert -->|clear| clear
  assert -->|findings| findings
  assert -->|unavailable| stopped
```
