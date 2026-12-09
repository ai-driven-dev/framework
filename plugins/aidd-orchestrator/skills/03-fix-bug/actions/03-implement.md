# 03 - Implement the correction

```mermaid
flowchart TD
  entry(["Task folder, debug.md, review base, any plan and any findings."])
  brief["Set the expected behavior, scope and proof in a brief"]
  implement[["executor agent captures the failing regression check, applies the plan or the smallest correction, commits it with /aidd-vcs:01-commit and runs /aidd-dev:03-assert on that SHA until it passes, into assert.md"]]
  candidate-ready([Committed SHA with regression proof and passing assert.md])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Required check or permitted commit unavailable])
  entry --> brief
  brief --> implement
  implement -->|assert-passed| candidate-ready
  implement -->|scope-exceeded| needs-plan
  implement -->|contradicts-cause| diagnosis-invalidated
  implement -->|no-proof| blocked
```

## Rules

- Use a dedicated fix branch and isolate unrelated staged changes.
- Stage only the correction and its regression tests.
- Restart from the pre-fix state after a rejected diagnosis and preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
- Pass the shared task folder to the executor.
