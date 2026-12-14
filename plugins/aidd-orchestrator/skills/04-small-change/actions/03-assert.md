# 03 - Assert

```mermaid
flowchart TD
  entry(["Pushed SHA and source.md"])
  assert[["validator agent runs /aidd-dev:03-assert on the pushed SHA into assert.md"]]
  clear([Behavior proven])
  findings([Assert findings])
  stopped([Assert unavailable])
  entry --> assert
  assert -->|clear| clear
  assert -->|findings| findings
  assert -->|unavailable| stopped
```
