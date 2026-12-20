# 02 - Pin

```mermaid
flowchart TD
  entry(["scope.md"])
  pin[["executor agent runs /aidd-dev:06-test characterize on the scope of scope.md, committing the tests with /aidd-vcs:01-commit, into pin.md with the commit SHA, each pinned test by path and, for the performance axis, the baseline measurement of the scope under the project's benchmark or a timed run"]]
  net["Run the pinned tests on the untouched code"]
  pinned(["pin.md ready"])
  stopped(["Net unproven or scope uncoverable"])
  entry --> pin
  pin -->|pinned| net
  pin -->|blocked| stopped
  net -->|green| pinned
  net -->|red| stopped
```

## Rules

- The net must pass on the untouched code: a red net means the scope is not understood, so stop and say which test failed.
- A bug the characterization reveals is noted in pin.md and never fixed in this run.
