# 02 - Pin

```mermaid
flowchart TD
  entry(["scope.md"])
  pin[["executor agent runs /aidd-dev:06-test characterize on the scope of scope.md, committing the tests with /aidd-vcs:01-commit, into pin.md with the commit SHA, its output, each behavior it pins that looks wrong and, for the performance axis, the baseline measurement of the scope under the project's benchmark or a timed run"]]
  pinned(["pin.md ready"])
  stopped(["Scope uncoverable"])
  entry --> pin
  pin -->|pinned| pinned
  pin -->|blocked| stopped
```
